/*
 * Filter widget control
 *
 * Data attributes:
 * - data-control="filterwidget" - enables the filter widget
 * - data-popover-template - selector of the template wrapping each scope popover form
 * - data-update-handler - AJAX handler for scope updates
 * - data-load-handler - AJAX handler for the popover form of a scope rendered without its form template
 * - data-page-name - page parameter to reset when a filter is applied
 * - data-list-linkage - id of the linked list widget, shown as updating while a scope update redraws it
 * - data-save-handler, data-apply-saved-handler, data-delete-saved-handler - AJAX handlers that save,
 *   apply and delete named sets of scope values from the filter menu
 *
 * Events:
 * - filter-scope:change - dispatched on the scope element after its value is updated
 *
 * JavaScript API:
 * jax.fetchControl(element, 'filterwidget')
 *
 * Covers the built-in scope types (checkbox, switch, dropdown), the popover
 * scope types backed by filter widgets (text, number, date, group) and inline
 * scopes that carry their own apply and clear buttons.
 */
'use strict';

import { Popover } from '../../controls/popover/popover.js';
import DragScroll from '../../controls/drag-scroll/drag-scroll.js';
import { isTouchEnabled } from '../liststructure/liststructure.js';

export function registerFilterWidget(jax) {
    jax.registerControl('filterwidget', class extends jax.ControlBase {
        init() {
            this.config = Object.assign({
                popoverTemplate: null,
                updateHandler: null,
                loadHandler: null,
                pageName: null,
                saveHandler: null,
                applySavedHandler: null,
                deleteSavedHandler: null
            }, this.config);

            this.popover = null;
            this.activeScope = null;
        }

        connect() {
            this.listen('click', this.onClick);
            this.listen('ajax:update', this.onContainerUpdate);

            // Native listeners for Bootstrap's dotted event names
            this.element.addEventListener('change.bs.combobox', this.proxy(this.onPickDropdown));
            this.element.addEventListener('shown.bs.combobox', this.proxy(this.onDropdownShown));
            this.element.addEventListener('keydown', this.proxy(this.onDropdownSearchKeydown));
            this.element.addEventListener('click', this.proxy(this.onDropdownSearchClick));

            // Capture phase, as the combobox keeps item events from bubbling
            this.element.addEventListener('click', this.proxy(this.onDropdownRepick), true);
            this.element.addEventListener('keydown', this.proxy(this.onDropdownRepick), true);

            // Window capture, ahead of Bootstrap's menu taking the arrow keys
            window.addEventListener('keydown', this.proxy(this.onDropdownOptionKeydown), true);

            this.bindScrollable();
            this.updateActiveCount();
        }

        disconnect() {
            this.element.removeEventListener('change.bs.combobox', this.proxy(this.onPickDropdown));
            this.element.removeEventListener('shown.bs.combobox', this.proxy(this.onDropdownShown));
            this.element.removeEventListener('keydown', this.proxy(this.onDropdownSearchKeydown));
            this.element.removeEventListener('click', this.proxy(this.onDropdownSearchClick));
            this.element.removeEventListener('click', this.proxy(this.onDropdownRepick), true);
            this.element.removeEventListener('keydown', this.proxy(this.onDropdownRepick), true);
            window.removeEventListener('keydown', this.proxy(this.onDropdownOptionKeydown), true);
            this.hidePopover();
            this.unbindScrollable();
        }

        bindScrollable() {
            this.scrollable = this.element.querySelector('.filter-scopes');
            if (this.scrollable) {
                this.dragScroll = new DragScroll(this.scrollable, {
                    scrollClassContainer: this.scrollable.parentNode,
                    useFade: true
                });
            }

            // Primary tabs scroll inside their group
            const primaryGroup = this.element.querySelector('.filter-primary > .filter-group');
            if (primaryGroup?.querySelector('.scope-tabs')) {
                this.primaryScrollable = primaryGroup;
                this.primaryDragScroll = new DragScroll(primaryGroup, {
                    scrollClassContainer: primaryGroup.parentNode,
                    useFade: true
                });
                this.revealActiveTab();
            }
        }

        unbindScrollable() {
            if (this.dragScroll) {
                this.dragScroll.dispose();
            }

            if (this.primaryDragScroll) {
                this.primaryDragScroll.dispose();
            }

            this.dragScroll = null;
            this.scrollable = null;
            this.primaryDragScroll = null;
            this.primaryScrollable = null;
        }

        // Rebinds on container replace, keeps primary tabs in view
        onContainerUpdate(ev) {
            if (ev.target === this.element) {
                this.unbindScrollable();
                this.bindScrollable();
                this.updateActiveCount();
            }
            else if (this.primaryScrollable && ev.target instanceof Node && this.primaryScrollable.contains(ev.target)) {
                this.revealActiveTab();
            }
        }

        // Scrolls the active primary tab into view
        revealActiveTab() {
            const scrollable = this.primaryScrollable,
                tab = scrollable ? scrollable.querySelector('.scope-tabs .active') : null;

            if (tab && this.primaryDragScroll) {
                this.primaryDragScroll.goToElement(tab, undefined, { duration: 0 });
            }

            this.primaryDragScroll?.fixScrollClasses();
        }

        // Updates the active scope count and scroll edges
        updateActiveCount() {
            const badge = this.element.querySelector('[data-filter-count]');

            if (badge && this.scrollable) {
                const count = [...this.scrollable.querySelectorAll(':scope > .filter-group')]
                    .filter((group) => group.querySelector('.filter-scope.active'))
                    .length;

                badge.hidden = count === 0;
                badge.querySelector('[data-filter-count-value]').textContent = String(count);
            }

            this.dragScroll?.fixScrollClasses();
        }

        onClick(ev) {
            if (!ev.target.closest) {
                return;
            }

            // Saved filters, from the filter menu
            const savedItem = ev.target.closest('[data-filter-save], [data-filter-saved], [data-filter-manage-saved]');
            if (savedItem && this.element.contains(savedItem)) {
                ev.preventDefault();

                if (savedItem.hasAttribute('data-filter-saved')) {
                    this.applySavedFilters(savedItem.dataset.filterSaved);
                }
                else {
                    this.showSavedFiltersPopover(savedItem.hasAttribute('data-filter-save') ? 'save' : 'manage');
                }
                return;
            }

            const tab = ev.target.closest('[data-filter-tab-value]');
            if (tab && this.element.contains(tab)) {
                ev.preventDefault();
                this.hidePopover();
                this.submitUpdate(tab.closest('.scope-tabs'), { value: tab.dataset.filterTabValue });
                return;
            }

            const clearScope = ev.target.closest('[data-filter-clear-scope]');
            if (clearScope && this.element.contains(clearScope)) {
                ev.preventDefault();
                const scope = clearScope.closest('.filter-group')?.querySelector('.filter-scope');
                this.hidePopover();
                this.submitUpdate(scope, { clearScope: true });
                return;
            }

            const checkboxScope = ev.target.closest('button.filter-scope.scope-checkbox, a.filter-scope.scope-checkbox');
            if (checkboxScope && this.element.contains(checkboxScope)) {
                ev.preventDefault();
                this.hidePopover();
                this.submitUpdate(checkboxScope, { value: checkboxScope.classList.contains('active') ? 0 : 1 });
                return;
            }

            // Inline scope actions
            const actionEl = ev.target.closest('.filter-scope [data-filter-action]');
            if (actionEl && this.element.contains(actionEl)) {
                if (actionEl.dataset.filterAction === 'apply') {
                    this.onClickInlineScopeApply(ev, actionEl);
                }
                else if (actionEl.dataset.filterAction === 'clear') {
                    this.onClickInlineScopeClear(ev, actionEl);
                }
                return;
            }

            // Popover scope trigger
            const scopeLink = ev.target.closest('a.filter-scope');
            if (scopeLink && this.element.contains(scopeLink)) {
                ev.preventDefault();
                this.onClickScopePopover(scopeLink);
            }
        }

        //
        // Popover Scope
        //

        // Bound directly, as the popover sits outside the widget
        initContainer(container) {
            container.addEventListener('click', (ev) => {
                const actionEl = ev.target.closest('[data-filter-action]');
                if (!actionEl) {
                    return;
                }

                if (actionEl.dataset.filterAction === 'apply') {
                    this.onClickScopeApply(ev, container);
                }
                else if (actionEl.dataset.filterAction === 'clear') {
                    this.onClickScopeClear(ev);
                }
                else if (actionEl.dataset.filterAction === 'delete-saved') {
                    this.deleteSavedFilters(actionEl);
                }
            });

            // Save form: new name and saved set clear each other
            container.addEventListener('input', (ev) => {
                if (ev.target.name === 'savedFilterName' && ev.target.form) {
                    this.syncSaveForm(ev.target.form, ev.target);
                }
            });

            container.addEventListener('change', (ev) => {
                if (ev.target.name === 'savedFilterExisting' && ev.target.form) {
                    this.syncSaveForm(ev.target.form, ev.target);
                }
            });

            // Save form saves on its button and on Enter
            container.addEventListener('submit', (ev) => {
                if (ev.target.querySelector('[data-filter-action="save"]')) {
                    ev.preventDefault();
                    this.saveFilters(ev.target);
                }
            });
        }

        onClickScopePopover(scopeLink) {
            // Second click closes the filter scope
            if (this.activeScope === scopeLink) {
                if (this.popover) {
                    this.popover.hide();
                }
                return;
            }

            // Hide any old scopes
            this.hidePopover();

            this.activeScope = scopeLink;

            this.showPopover(scopeLink);
        }

        onClickScopeApply(ev, container) {
            ev.preventDefault();

            this.submitUpdate(this.activeScope, jax.values(container.querySelector('form')));

            this.hidePopover();
        }

        onClickScopeClear(ev) {
            ev.preventDefault();

            this.submitUpdate(this.activeScope, {
                clearScope: true
            });

            this.hidePopover();
        }

        onHideScopePopover(scopeLink, popover) {
            if (this.activeScope === scopeLink) {
                this.activeScope = null;
            }

            if (this.popover === popover) {
                this.popover = null;
            }
        }

        // hidePopover closes the active scope popover.
        hidePopover() {
            if (this.popover) {
                this.popover.hide();
                this.popover = null;
            }

            this.activeScope = null;
        }

        // Shows a scope popover with the given or scope form
        showPopover(scopeLink, formHtml = null) {
            const scopeName = scopeLink.dataset.scopeName;

            const popover = new Popover(scopeLink, {
                content: renderTemplate(this.getPopoverTemplate(), { scopeName: scopeName }),
                modal: false,
                highlightModalTarget: true,
                closeOnPageClick: true,
                placement: 'bottom',
                onCheckDocumentClickTarget: (target) => this.onCheckDocumentClickTargetDatePicker(target),
                onClose: () => this.onHideScopePopover(scopeLink, popover)
            });

            this.popover = popover;
            popover.show();

            // A popover:showing listener cancelled it
            const container = popover.getContainer();
            if (!container) {
                this.popover = null;
                this.activeScope = null;
                return;
            }

            // Prerendered form opens without a request
            const formTemplate = formHtml === null ? this.scopeFormTemplate(scopeLink) : null;

            if (formHtml !== null) {
                this.setPopoverContent(container, formHtml);
            }
            else if (formTemplate) {
                this.setPopoverContent(container, formTemplate.innerHTML);
            }
            else {
                jax.request(container.querySelector('form'), this.config.loadHandler, {
                    success: (data) => {
                        if (popover.element && typeof data.result === 'string') {
                            this.setPopoverContent(container, data.result);
                        }
                    }
                });
            }

            // Bind events
            this.initContainer(container);
        }

        // setPopoverContent places the scope form and inits its controls
        setPopoverContent(container, html) {
            container.querySelector('.control-filter-popover').innerHTML = html;

            this.bindPopoverContent(container);

            jax.Events.dispatch('render');
        }

        getPopoverTemplate() {
            const template = this.config.popoverTemplate ? document.querySelector(this.config.popoverTemplate) : null;

            return template ? template.innerHTML : '';
        }

        // Popover form prerendered with the scope
        scopeFormTemplate(scopeLink) {
            const group = scopeLink.closest('.filter-group');

            return group ? group.querySelector(':scope > template[data-scope-form]') : null;
        }

        // Date picker clicks keep the popover open
        onCheckDocumentClickTargetDatePicker(target) {
            return !!(target && target.closest && target.closest('[data-vc="calendar"]'));
        }

        // bindPopoverContent wires group filter option loading
        bindPopoverContent(container) {
            const group = container.querySelector('[data-control="groupfilter"]');
            if (group) {
                this.bindGroupFilter(group);
            }
        }

        bindGroupFilter(group) {
            const locker = group.querySelector('[data-groupfilter-datalocker]'),
                availableList = group.querySelector('[data-groupfilter-available]'),
                activeList = group.querySelector('[data-groupfilter-active]'),
                handler = group.dataset.optionsHandler;

            const activeIds = () => {
                try { return JSON.parse(locker.value) || []; }
                catch (e) { return []; }
            };

            const saveIds = (ids) => {
                locker.value = JSON.stringify(ids);
            };

            let availableOptions = [],
                selectedOptions = [];

            // Selected options as chips, available ones as rows
            const renderItem = (list, option, isActive) => {
                const li = document.createElement('li');
                li.dataset.itemId = option.id;
                li.className = isActive ? 'is-active' : '';
                li.innerHTML = isActive
                    ? '<span class="chip"><span class="chip-label"></span><button type="button" class="chip-dismiss"></button></span>'
                    : '<button type="button" class="filter-item"><span class="filter-item-label"></span></button>';
                const button = li.querySelector('button');
                li.querySelector(isActive ? '.chip-label' : '.filter-item-label').textContent = option.name;
                button.setAttribute('aria-label', (isActive
                    ? group.dataset.removeLabel || 'Remove :name'
                    : group.dataset.addLabel || 'Add :name').replace(':name', option.name));
                const iconClass = isActive ? group.dataset.removeIcon : group.dataset.addIcon;
                if (iconClass) {
                    const icon = document.createElement('i');
                    icon.className = iconClass + (isActive ? '' : ' filter-item-icon');
                    icon.setAttribute('aria-hidden', 'true');
                    button.appendChild(icon);
                }
                button.addEventListener('click', () => {
                    const ids = activeIds(),
                        index = ids.indexOf(option.id),
                        wasFocused = document.activeElement === button;

                    if (index > -1) {
                        ids.splice(index, 1);
                        selectedOptions = selectedOptions.filter(item => item.id !== option.id);
                    }
                    else {
                        ids.push(option.id);
                        selectedOptions.push(option);
                    }

                    saveIds(ids);
                    renderLists();
                    if (wasFocused) {
                        const targetList = index > -1 ? availableList : activeList,
                            target = [...targetList.children].find(item => item.dataset.itemId === String(option.id));
                        (target?.querySelector('button') || group.querySelector('input[name="search"]'))?.focus();
                    }
                });
                list.appendChild(li);
            };

            const renderLists = () => {
                const ids = activeIds();
                availableList.innerHTML = '';
                activeList.innerHTML = '';
                selectedOptions.forEach((option) => {
                    if (ids.includes(option.id)) {
                        renderItem(activeList, option, true);
                    }
                });
                availableOptions.forEach((option) => {
                    if (!ids.includes(option.id)) {
                        renderItem(availableList, option, false);
                    }
                });
            };

            const renderOptions = (options, preserveSelection = false) => {
                availableOptions = options.available || [];
                if (!preserveSelection) {
                    selectedOptions = options.active || [];
                }
                renderLists();
            };

            // Expose for the search input's AJAX response
            group.addEventListener('ajax:done', (ev) => {
                const data = ev.detail && ev.detail.data;
                if (data && data.options) {
                    renderOptions(data.options, true);
                }
            });

            // Only a form rendered without options requests them
            const initialOptions = readJson(group.dataset.options);

            if (initialOptions) {
                renderOptions(initialOptions);
            }
            else {
                jax.request(group, handler, {
                    success: (data) => {
                        if (data.options) {
                            renderOptions(data.options);
                        }
                    }
                });
            }

            this.focusGroupSearch(group);
        }

        // Caret to end of search, skipped on touch devices
        focusGroupSearch(group) {
            const input = group.querySelector('input[name="search"]');

            if (!input || isTouchEnabled()) {
                return;
            }

            input.focus({ preventScroll: true });
            input.setSelectionRange(input.value.length, input.value.length);
        }

        //
        // Inline Scope
        //

        onClickInlineScopeApply(ev, actionEl) {
            ev.preventDefault();

            const scope = actionEl.closest('.filter-scope');

            this.submitUpdate(scope, jax.values(scope));

            this.hidePopover();
        }

        onClickInlineScopeClear(ev, actionEl) {
            ev.preventDefault();

            const scope = actionEl.closest('.filter-scope');

            this.submitUpdate(scope, {
                clearScope: true
            });

            this.hidePopover();
        }

        //
        // Saved filters
        //

        // Opens the save or manage form below the filter menu
        showSavedFiltersPopover(kind) {
            const anchor = this.element.querySelector('.filter-setup > [data-bs-toggle="menu"]'),
                template = this.element.querySelector(`template[data-filter-${kind}-form]`);

            if (!anchor || !template) {
                return;
            }

            this.hidePopover();
            this.activeScope = anchor;
            this.showPopover(anchor, template.innerHTML);

            const control = this.popover?.getContainer()?.querySelector('input:not([type="hidden"]), button');
            if (control) {
                requestAnimationFrame(() => control.focus());
            }
        }

        // New name and saved set clear each other; relabels the button
        syncSaveForm(form, changed) {
            const input = form.querySelector('[name="savedFilterName"]'),
                select = form.querySelector('[name="savedFilterExisting"]'),
                button = form.querySelector('[data-filter-action="save"]');

            if (!input || !select) {
                return;
            }

            if (changed === select && select.value) {
                input.value = '';
            }
            else if (changed === input && input.value && select.value) {
                select.value = '';

                // The select list shows the reset only once it hears of the change
                select.dispatchEvent(new Event('change', { bubbles: true }));
            }

            // A name is needed only while no saved set is picked
            input.required = !select.value;

            if (button && button.dataset.labelSave) {
                button.textContent = select.value ? button.dataset.labelUpdate : button.dataset.labelSave;
            }
        }

        // Saves scope values under the picked set or new name
        saveFilters(form) {
            const input = form.querySelector('[name="savedFilterName"]'),
                select = form.querySelector('[name="savedFilterExisting"]'),
                name = (select && select.value) || (input ? input.value.trim() : '');

            if (!this.config.saveHandler || !form.reportValidity() || !name) {
                input?.focus();
                return;
            }

            jax.request(this.element, this.config.saveHandler, {
                data: { savedFilterName: name }
            });

            this.hidePopover();
        }

        // Applies a saved set
        applySavedFilters(name) {
            if (!this.config.applySavedHandler) {
                return;
            }

            this.hidePopover();
            this.element.classList.add('is-loading');
            this.setListUpdating(true);

            const options = { data: { savedFilterName: name } };

            // Reset the shared page parameter, as a scope update does
            if (this.config.pageName) {
                options.query = { [this.config.pageName]: null };
            }

            jax.request(this.element, this.config.applySavedHandler, options)
                .always(() => {
                    this.element.classList.remove('is-loading');
                    this.setListUpdating(false);
                });
        }

        // Deletes a saved set and its row
        deleteSavedFilters(button) {
            if (!this.config.deleteSavedHandler) {
                return;
            }

            jax.request(this.element, this.config.deleteSavedHandler, {
                data: { savedFilterName: button.dataset.savedName }
            });

            const row = button.closest('li'),
                list = row ? row.parentElement : null;

            row?.remove();

            if (!list || !list.children.length) {
                this.hidePopover();
            }
            else {
                list.querySelector('button')?.focus();
            }
        }

        //
        // Dropdowns and switches
        //

        // Copies the picked option's mark and updates the scope
        onPickDropdown(ev) {
            const toggle = ev.target instanceof Element ? ev.target.closest('.filter-scope > .combobox-toggle') : null;
            const scope = toggle ? toggle.closest('.filter-scope') : null;
            const item = scope ? scope.querySelector('.menu .menu-item.selected') : null;

            if (!item || !this.element.contains(scope)) {
                return;
            }

            const mark = [...item.children].filter((child) => !child.classList.contains('menu-item-content'));
            toggle.querySelector('[data-scope-mark]')?.replaceChildren(...mark.map((child) => child.cloneNode(true)));

            this.hidePopover();
            this.submitUpdate(scope, { value: item.dataset.bsValue });
        }

        // Focus the picked option, or scroll to it with a search
        onDropdownShown(ev) {
            const toggle = ev.target instanceof Element ? ev.target.closest('.filter-scope > .combobox-toggle') : null;
            const scope = toggle ? toggle.closest('.filter-scope') : null;
            const item = scope ? scope.querySelector('.menu .menu-item.selected') : null;
            const search = scope ? scope.querySelector('.menu .combobox-search-input') : null;

            // Sync the clear button with the emptied search
            if (search && this.element.contains(search)) {
                search.dispatchEvent(new Event('input', { bubbles: true }));
            }

            if (!item || !this.element.contains(item)) {
                return;
            }

            if (search) {
                requestAnimationFrame(() => item.scrollIntoView({ block: 'nearest' }));
                return;
            }

            requestAnimationFrame(() => item.focus());
        }

        // Enter in a dropdown's search box picks the first option that matches
        onDropdownSearchKeydown(ev) {
            if (ev.key !== 'Enter' || !ev.target.matches || !ev.target.matches('.filter-scope .combobox-search-input')) {
                return;
            }

            ev.preventDefault();

            const item = [...ev.target.closest('.menu').querySelectorAll('.menu-item[data-bs-value]')]
                .find((option) => option.style.display !== 'none' && !option.disabled);

            if (item) {
                item.click();
            }
        }

        // Arrow, Home and End keys move through a dropdown's options, and up from the first to its search box
        onDropdownOptionKeydown(ev) {
            if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key)) {
                return;
            }

            const item = ev.target.closest ? ev.target.closest('.filter-scope > .menu > .combobox-options > .menu-item') : null;
            if (!item || !this.element.contains(item)) {
                return;
            }

            ev.preventDefault();
            ev.stopPropagation();

            const options = [...item.parentElement.querySelectorAll('.menu-item[data-bs-value]')]
                .filter((option) => option.style.display !== 'none' && !option.disabled);
            const ends = { Home: options[0], End: options[options.length - 1] };
            const next = ends[ev.key] || options[options.indexOf(item) + (ev.key === 'ArrowDown' ? 1 : -1)];
            const search = ev.key === 'ArrowUp' ? item.closest('.menu').querySelector('.combobox-search-input') : null;

            (next || search || item).focus();
        }

        // Keeps search box clicks from closing the menu
        onDropdownSearchClick(ev) {
            if (ev.target.closest && ev.target.closest('.filter-scope .menu .combobox-search')) {
                ev.stopPropagation();
            }
        }

        // Picking the picked option again closes the menu
        onDropdownRepick(ev) {
            if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') {
                return;
            }

            const item = ev.target.closest ? ev.target.closest('.filter-scope > .menu .menu-item.selected') : null;

            if (item && this.element.contains(item)) {
                item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
            }
        }

        //
        // AJAX
        //

        submitUpdate(scope, data) {
            if (!this.config.updateHandler || !scope) {
                return;
            }

            const scopeName = scope.dataset.scopeName,
                restoreTabFocus = !!scope.querySelector('[data-filter-tab-value]:focus');

            data = data || {};
            data.scopeName = scopeName;

            this.element.classList.add('is-loading');
            this.setListUpdating(true);

            const submitData = { data: data };

            // Reset the shared page parameter when a filter is applied
            if (this.config.pageName) {
                submitData.query = { [this.config.pageName]: null };
            }

            jax.request(this.element, this.config.updateHandler, submitData)
                .always(() => {
                    this.element.classList.remove('is-loading');
                    this.setListUpdating(false);
                })
                .done(() => {
                    this.updateActiveCount();
                    // Trigger dependsOn updates on successful requests
                    this.element.querySelectorAll('[data-scope-name]').forEach((el) => {
                        if (el.dataset.scopeName === scopeName) {
                            if (restoreTabFocus) {
                                const tab = el.querySelector('[data-filter-tab-value][aria-pressed="true"]');
                                tab?.focus({ preventScroll: true });
                                tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                            }
                            jax.Events.dispatch('filter-scope:change', { target: el });
                        }
                    });
                });
        }

        // Marks the linked list as updating
        setListUpdating(isUpdating) {
            const listId = this.element.dataset.listLinkage;
            const container = listId ? document.getElementById(listId) : null;
            const listElement = container ? container.querySelector(':scope > .control-list') : null;
            const list = listElement ? jax.fetchControl(listElement, 'listwidget') : null;

            if (list && list.setUpdating) {
                list.setUpdating(isUpdating);
            }
        }
    });
}

// Fills {{ name }} placeholders with escaped values
function renderTemplate(template, values) {
    return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name) => escapeHtml(values[name] ?? ''));
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[char]);
}

// Parses JSON, or null when missing or invalid
function readJson(value) {
    if (!value) {
        return null;
    }

    try {
        return JSON.parse(value);
    }
    catch (e) {
        return null;
    }
}
