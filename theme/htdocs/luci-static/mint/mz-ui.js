/*
 * mint - shared UI helpers (device-agnostic)
 * Copyright (C) 2026 LianXia233
 * Licensed to the public under the GNU General Public License v3.0.
 *
 * Loaded on every admin page. Owns apply/revert notifications and
 * cbi-dynlist edit/delete affordances. The overview renderer
 * (overview-dashboard.js) is a separate file.
 */
(function () {
	'use strict';

	function tr(s) {
		if (!s || typeof s !== 'string')
			return s;
		try {
			if (typeof _ === 'function') {
				var t = _(s);
				if (t && t !== s)
					return t;
			}
		} catch (e) { /* fall through to the msgid */ }
		return s;
	}

	/* ==== Apply feedback: success / revert notifications ====
	   LuCI closes the apply modal without any success message; listen
	   for the uci-applied / uci-reverted events and surface one. */
	function mzNotify(msg, cls) {
		try {
			var box = document.createElement('div');
			box.className = 'alert-message mz-apply-success ' + (cls || 'success');
			box.setAttribute('role', 'alert');
			var p = document.createElement('p');
			p.style.margin = '0';
			p.textContent = msg;
			box.appendChild(p);
			var main = document.getElementById('maincontent') || document.body;
			main.insertBefore(box, main.firstChild);
			box.classList.add('fade-in');
			setTimeout(function () {
				box.style.transition = 'opacity .4s';
				box.style.opacity = '0';
				setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 450);
			}, 6000);
		} catch (err) {}
	}

	document.addEventListener('uci-applied', function () {
		try { sessionStorage.setItem('mz-apply-ok', String(Date.now())); } catch (err) {}
		mzNotify(tr('Configuration applied successfully.'), 'success');
	});

	document.addEventListener('uci-reverted', function () {
		mzNotify(tr('Reverted to the last saved configuration.'), 'notice');
	});

	/* LuCI reloads the page right after a successful apply, which would
	   swallow the notification - replay it once on the fresh page. */
	try {
		var ts = parseInt(sessionStorage.getItem('mz-apply-ok'), 10);
		if (ts && (Date.now() - ts) < 30000) {
			sessionStorage.removeItem('mz-apply-ok');
			setTimeout(function () { mzNotify(tr('Configuration applied successfully.'), 'success'); }, 600);
		}
	} catch (err) {}

	/* ==== cbi-dynlist edit/delete affordances ====
	   LuCI dynlists have no visible edit or delete controls: delete is
	   bound to an invisible ::after hotspot and in-place editing does
	   not exist. Inject explicit edit/delete buttons per item. */
	function mzDlFindInstance(dl) {
		if (!dl)
			return null;
		try {
			if (typeof L !== 'undefined' && L.dom && typeof L.dom.findClassInstance === 'function')
				return L.dom.findClassInstance(dl);
		} catch (err) {}
		return null;
	}

	function mzDlFireChange(dl, value, inst) {
		if (!dl)
			return;
		try {
			dl.dispatchEvent(new CustomEvent('cbi-dynlist-change', {
				bubbles: true,
				detail: { instance: inst || null, element: dl, value: value || '', add: true }
			}));
		} catch (err) {}
	}

	function mzDlItemValues(dl, exceptItem) {
		var vals = [];
		if (!dl)
			return vals;
		dl.querySelectorAll(':scope > .item').forEach(function (it) {
			if (it === exceptItem)
				return;
			var h = it.querySelector(':scope > input[type="hidden"]') || it.querySelector('input[type="hidden"]');
			if (h)
				vals.push(h.value);
		});
		return vals;
	}

	function mzDlStartEdit(item) {
		if (!item || item.querySelector('.mz-dl-edit-input'))
			return;
		var hidden = item.querySelector(':scope > input[type="hidden"]') || item.querySelector('input[type="hidden"]');
		var span = item.querySelector(':scope > span') || item.querySelector('span');
		if (!hidden || !span)
			return;

		var old = hidden.value;
		var input = document.createElement('input');
		input.type = 'text';
		input.className = 'cbi-input-text mz-dl-edit-input';
		input.value = old;
		input.setAttribute('aria-label', tr('Edit'));
		span.style.display = 'none';
		item.insertBefore(input, span);

		/* One terminal transition per edit session. Blur fires when the
		   input is removed (Escape / Enter / duplicate rejection), so the
		   guard below is what keeps removeChild -> blur -> commit from
		   re-entering and throwing NotFoundError. */
		var settled = false;
		var cleanup = function () {
			input.removeEventListener('blur', onBlur);
			if (input.parentNode)
				input.parentNode.removeChild(input);
			span.style.display = '';
		};

		var tryCommit = function (fromBlur) {
			if (settled)
				return false;
			var v = input.value.trim();
			if (!v || v === old) {
				settled = true;
				cleanup();
				return true;
			}

			var dl = item.closest('.cbi-dynlist');
			var inst = mzDlFindInstance(dl);
			var allowDup = !!(inst && inst.options && inst.options.allowduplicates);
			if (!allowDup && mzDlItemValues(dl, item).indexOf(v) > -1) {
				/* Keep the editor open on Enter so the user can correct the
				   value; on blur there is no editor left to correct, so
				   restore the original silently instead of losing focus. */
				if (!fromBlur) {
					input.classList.add('mz-dl-invalid');
					input.setAttribute('aria-invalid', 'true');
					input.title = tr('Value already exists');
					input.focus();
					return false;
				}
				settled = true;
				cleanup();
				return false;
			}

			settled = true;
			cleanup();

			/* Update in place: ordering, drag-and-drop bindings, widget
			   metadata and duplicate detection all stay intact. Removing
			   and re-adding the item used to move it to the end and drop
			   duplicate entries. */
			span.textContent = v;
			hidden.value = v;
			hidden.dispatchEvent(new Event('change', { bubbles: true }));
			mzDlFireChange(dl, v, inst);
			return true;
		};
		var onBlur = function () { tryCommit(true); };

		input.addEventListener('input', function () {
			if (input.classList.contains('mz-dl-invalid')) {
				input.classList.remove('mz-dl-invalid');
				input.removeAttribute('aria-invalid');
				input.removeAttribute('title');
			}
		});
		input.addEventListener('keydown', function (ev) {
			if (ev.key === 'Enter') {
				ev.preventDefault();
				ev.stopPropagation();
				tryCommit(false);
			} else if (ev.key === 'Escape') {
				ev.preventDefault();
				ev.stopPropagation();
				if (settled)
					return;
				settled = true;
				cleanup();
			}
		});
		input.addEventListener('blur', onBlur);
		input.focus();
		input.select();
	}

	function mzDlAttach(item) {
		if (!item || item.querySelector('.mz-dl-actions'))
			return;
		var actions = document.createElement('div');
		actions.className = 'mz-dl-actions';

		var edit = document.createElement('button');
		edit.type = 'button';
		edit.className = 'mz-dl-btn mz-dl-edit';
		edit.textContent = '✎';
		edit.setAttribute('aria-label', tr('Edit'));
		edit.addEventListener('click', function (ev) {
			ev.preventDefault();
			ev.stopPropagation();
			mzDlStartEdit(item);
		});

		var del = document.createElement('button');
		del.type = 'button';
		del.className = 'mz-dl-btn mz-dl-del';
		del.textContent = '✕';
		del.setAttribute('aria-label', tr('Delete'));
		del.addEventListener('click', function (ev) {
			ev.preventDefault();
			ev.stopPropagation();
			var dl = item.closest('.cbi-dynlist');
			var inst = mzDlFindInstance(dl);
			if (inst && typeof inst.removeItem === 'function') {
				inst.removeItem(dl, item);
			} else {
				var old = '';
				var h = item.querySelector('input[type="hidden"]');
				if (h)
					old = h.value;
				if (item.parentNode)
					item.parentNode.removeChild(item);
				mzDlFireChange(dl, old, null);
			}
		});

		actions.appendChild(edit);
		actions.appendChild(del);
		item.appendChild(actions);
	}

	function mzDlEnhance(root) {
		if (!root || !root.querySelectorAll)
			return;
		var lists = [];
		if (root.matches && root.matches('.cbi-dynlist'))
			lists.push(root);
		root.querySelectorAll('.cbi-dynlist').forEach(function (dl) { lists.push(dl); });
		lists.forEach(function (dl) {
			dl.querySelectorAll(':scope > .item').forEach(mzDlAttach);
		});
	}

	/* ==== Section headings that embed a status pill ====
	   Some third-party views inline `display:flex;justify-content:space-between`
	   on an <h3> and drop a <span class="label"> pill inside (e.g. the port
	   status panel). The theme's own section-heading rules can reflow the
	   pill onto its own line, which reads as a broken heading. */
	function mzH3Pill(root) {
		if (!root || !root.querySelectorAll)
			return;
		var sel = '#mz-view .cbi-section > h3, #mz-view .cbi-section-node > h3, ' +
			'.mz-sys-panel > h3, .mz-port-panel > h3, .mz-net-card-header > h3';
		var list = [];
		if (root.matches && root.matches(sel))
			list.push(root);
		root.querySelectorAll(sel).forEach(function (h) { list.push(h); });
		list.forEach(function (h) {
			if (h.querySelector(':scope > .label, :scope > .badge'))
				h.classList.add('mz-h3-pill');
		});
	}

	/* Detect a *native* LuCI dropdown widget on a given node. */
	function mzNativeDD(dd) {
		try {
			if (typeof L === 'undefined' || !L.dom || !L.ui || !L.ui.Dropdown)
				return null;
			var inst = L.dom.findClassInstance(dd);
			if (!inst)
				return null;
			if (typeof L.ui.Dropdown === 'function' && inst instanceof L.ui.Dropdown)
				return inst;
			if (typeof inst.openDropdown === 'function' ||
			    typeof inst.toggleItem === 'function')
				return inst;
		} catch (e) {}
		return null;
	}

	function mzDropdownFallback(root) {
		/* Minimal fallback for stripped cbi.js builds that leave a bare
		   .cbi-dropdown in the DOM with no widget JS. It is inert whenever
		   the native widget exists, and it never guesses form submission:
		   an event-only widget must dispatch change, not save the page. */
		if (!root || !root.querySelectorAll)
			return;

		function notifyChange(dd, hidden, value) {
			if (hidden) {
				hidden.value = value;
				hidden.dispatchEvent(new Event('change', { bubbles: true }));
			}
			try {
				dd.dispatchEvent(new CustomEvent('cbi-dropdown-change', {
					bubbles: true,
					detail: { value: value }
				}));
			} catch (e) {}
		}

		function enhance(dd) {
			if (dd.getAttribute('data-mint-dd') === '1')
				return;
			var ul = dd.querySelector(':scope > ul');
			if (!ul)
				return;
			dd.setAttribute('data-mint-dd', '1');

			var items = Array.prototype.slice.call(ul.querySelectorAll(':scope > li'));
			var hidden = dd.querySelector(':scope > div > input[type=hidden]');

			function close() { dd.removeAttribute('open'); }

			function select(li) {
				items.forEach(function (o) { o.removeAttribute('selected'); });
				li.setAttribute('selected', '');
				var v = li.getAttribute('data-value');
				if (v === null) v = (li.textContent || '').trim();
				close();
				notifyChange(dd, hidden, v);
			}

			dd.querySelectorAll(':scope > .open, :scope > .more').forEach(function (c) {
				c.addEventListener('click', function (ev) {
					if (mzNativeDD(dd))
						return;
					ev.preventDefault();
					ev.stopPropagation();
					if (dd.hasAttribute('open')) close();
					else dd.setAttribute('open', '');
				});
			});

			dd.addEventListener('click', function (ev) {
				if (mzNativeDD(dd))
					return;
				var t = ev.target;
				if (t && t.closest && t.closest('li'))
					return;
				if (dd.querySelector(':scope > .open, :scope > .more') &&
					t && t.closest && t.closest('.open, .more'))
					return;
				ev.preventDefault();
				if (dd.hasAttribute('open')) { close(); return; }
				/* Native LuCI decides whether an action dropdown applies or
				   saves; the fallback only opens the menu and emits change
				   events from a concrete item selection. */
				dd.setAttribute('open', '');
			});

			items.forEach(function (li) {
				li.addEventListener('click', function (ev) {
					if (mzNativeDD(dd))
						return;
					ev.preventDefault();
					ev.stopPropagation();
					select(li);
				});
			});
		}

		var nodes = [];
		if (root.matches && root.matches('.cbi-dropdown'))
			nodes.push(root);
		root.querySelectorAll('.cbi-dropdown').forEach(function (n) { nodes.push(n); });
		nodes.forEach(enhance);

		/* Close any open fallback dropdown when clicking elsewhere (once).
		   Native widgets keep managing their own state. */
		if (!document.getElementById('mz-dd-outside')) {
			document.addEventListener('click', function (ev) {
				var t = ev.target;
				if (!(t && t.closest && t.closest('.cbi-dropdown')))
					document.querySelectorAll('.cbi-dropdown[open]').forEach(function (d) {
						if (!mzNativeDD(d))
							d.removeAttribute('open');
					});
			});
			var tag = document.createElement('div');
			tag.id = 'mz-dd-outside';
			tag.hidden = true;
			document.body.appendChild(tag);
		}
	}

	function mzEnhanceAll(root) {
		var scope = root || document;
		mzDlEnhance(scope);
		mzH3Pill(scope);
		mzDropdownFallback(scope);
	}

	function mzNodeRelevant(el) {
		if (!el || el.nodeType !== 1)
			return false;
		if (el.matches && el.matches('.cbi-dynlist, .cbi-dropdown, h3'))
			return true;
		return !!(el.querySelector && el.querySelector('.cbi-dynlist, .cbi-dropdown, h3'));
	}

	/* One debounced observer for the whole document. It filters mutations to
	   added nodes that can actually carry a dynlist / dropdown / heading and
	   enhances only those subtrees, so unrelated polling updates never
	   trigger a full-document querySelectorAll sweep. */
	var pendingRoots = [];
	var timer = null;
	function schedule(roots) {
		if (roots && roots.length) {
			roots.forEach(function (r) {
				if (r && pendingRoots.indexOf(r) < 0)
					pendingRoots.push(r);
			});
		}
		if (timer)
			return;
		timer = window.setTimeout(function () {
			timer = null;
			var batch = pendingRoots;
			pendingRoots = [];
			if (!batch.length) {
				mzEnhanceAll(document);
				return;
			}
			batch.forEach(function (r) {
				if (r && r.isConnected !== false)
					mzEnhanceAll(r);
			});
		}, 50);
	}

	if (window.MutationObserver && document.body) {
		new MutationObserver(function (mutations) {
			var roots = [];
			for (var i = 0; i < mutations.length; i++) {
				var added = mutations[i].addedNodes;
				for (var j = 0; j < added.length; j++) {
					if (mzNodeRelevant(added[j]))
						roots.push(added[j]);
				}
			}
			if (roots.length)
				schedule(roots);
		}).observe(document.body, { childList: true, subtree: true });
	}

	if (document.readyState === 'loading')
		document.addEventListener('DOMContentLoaded', function () { mzEnhanceAll(document); });
	else
		mzEnhanceAll(document);
})();