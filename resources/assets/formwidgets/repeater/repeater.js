/*
 * Repeater form widget base class
 *
 * Dependencies:
 * - SortableJS (vendor/sortablejs/sortable.esm.js)
 */
'use strict';

import { Popover } from '../../controls/popover/popover.js';

// One base class per framework instance, for its ControlBase
const baseClasses = new WeakMap();

// SortableJS is shared by every repeater, loaded on first use
let Sortable = null,
    sortablePromise = null;

export function createRepeaterFormWidgetBase(jax) {
    if (baseClasses.has(jax)) {
        return baseClasses.get(jax);
    }

    class RepeaterFormWidgetBase extends jax.ControlBase {
        init() {
            this.itemCount = 0;
            this.canAdd = true;
            this.canRemove = true;
            this.toolbarBusy = false;
            this.initDefaults();
        }

        initDefaults() {
            const defaults = {
                useReorder: true,
                sortableHandle: '.repeater-item-handle',
                addHandler: 'onAddItem',
                removeHandler: 'onRemoveItem',
                useDuplicate: true,
                duplicateHandler: 'onDuplicateItem',
                removeConfirm: 'Are you sure?',
                itemsExpanded: true,
                titleFrom: null,
                minItems: null,
                maxItems: null
            };

            // Default only missing attributes, as empty is PHP's false
            for (const key in defaults) {
                if (this.config[key] === undefined) {
                    this.config[key] = defaults[key];
                }
            }
        }

        connect() {
            if (this.config.useReorder) {
                this.bindSorting();
            }

            this.itemContainer = this.element.querySelector(':scope > .field-repeater-items');
            this.toolbar = this.element.querySelector(this.selectorToolbar);

            // Items
            this.listen('change', this.onElementChange);
            this.listen('input', this.onElementInput);
            this.listen('click', this.onElementClick);
            this.listen('show.bs.menu', this.onShowItemMenu);

            // Title added items
            if (this.itemContainer) {
                this.itemObserver = new MutationObserver((mutations) => {
                    mutations.forEach((mutation) => mutation.addedNodes.forEach((node) => {
                        if (node.nodeType === Node.ELEMENT_NODE && node.matches('.field-repeater-item')) {
                            this.queueItemTitle(node);
                        }
                    }));
                });
                this.itemObserver.observe(this.itemContainer, { childList: true });
            }

            // Toolbar add button posts through its own data-request attribute
            this.listen('ajax:done', this.onAjaxDone);

            this.countItems();
            this.togglePrompt();

            // External toolbar
            jax.pageReady().then(() => {
                if (!this.toolbar) {
                    return;
                }

                this.initToolbarExtensionPoint();
                this.mountExternalToolbarEventBusEvents();
                this.extendExternalToolbar();
            });
        }

        disconnect() {
            this.unmountExternalToolbarEventBusEvents();

            if (this.sortable) {
                this.sortable.destroy();
            }

            if (this.itemObserver) {
                this.itemObserver.disconnect();
                this.itemObserver = null;
            }

            if (this.titleFrame) {
                cancelAnimationFrame(this.titleFrame);
                this.titleFrame = null;
            }

            this.itemContainer = null;
            this.toolbar = null;
            this.sortableBody = null;
            this.sortable = null;
            this.toolbarExtensionPoint = null;
            this.externalToolbarEventBusObj = null;
        }

        //
        // External toolbar
        //

        initToolbarExtensionPoint() {
            const vueUtils = window.oc && window.oc.vueUtils;
            if (!this.config.externalToolbarBus || !vueUtils) {
                return;
            }

            const point = vueUtils.getToolbarExtensionPoint(this.config.externalToolbarBus, this.element);

            if (point) {
                this.toolbarExtensionPoint = point.state;
                this.externalToolbarEventBusObj = point.bus;
            }
        }

        mountExternalToolbarEventBusEvents() {
            if (!this.externalToolbarEventBusObj) {
                return;
            }

            this.externalToolbarEventBusObj.on('toolbarcmd', this.proxy(this.onToolbarExternalCommand));
            this.externalToolbarEventBusObj.on('extendapptoolbar', this.proxy(this.extendExternalToolbar));
        }

        unmountExternalToolbarEventBusEvents() {
            if (!this.externalToolbarEventBusObj) {
                return;
            }

            this.externalToolbarEventBusObj.off('toolbarcmd', this.proxy(this.onToolbarExternalCommand));
            this.externalToolbarEventBusObj.off('extendapptoolbar', this.proxy(this.extendExternalToolbar));
        }

        // Every field on the bus hears a command, the one in view runs it
        onToolbarExternalCommand(ev) {
            const prefix = 'repeater-toolbar-';

            if (typeof ev.command !== 'string' || !ev.command.startsWith(prefix) || !this.element.getClientRects().length) {
                return;
            }

            const cmd = ev.command.substring(prefix.length);

            // A group menu item names its group
            if (cmd.startsWith('add-group:')) {
                this.addGroupFromExternalToolbar(cmd.substring('add-group:'.length));
                return;
            }

            const button = this.toolbar && this.toolbar.querySelector(':scope > [data-repeater-cmd="' + cmd + '"]');
            if (button) {
                button.click();
            }
        }

        addGroupFromExternalToolbar(group) {
            const request = this.requestAddGroupItem(group),
                bus = this.externalToolbarEventBusObj;

            if (request && bus) {
                bus.emit('documentloadingstart');
                request.finally(() => bus.emit('documentloadingend')).catch(() => {});
            }
        }

        extendExternalToolbar() {
            if (!this.toolbar || !this.toolbarExtensionPoint || !this.element.getClientRects().length) {
                return;
            }

            this.toolbarExtensionPoint.splice(0, this.toolbarExtensionPoint.length);

            this.toolbarExtensionPoint.push({
                type: 'separator'
            });

            this.toolbar.querySelectorAll(':scope > button').forEach((button) => {
                const icon = button.querySelector('i'),
                    isAddGroup = button.dataset.repeaterCmd === 'add-group';

                this.toolbarExtensionPoint.push({
                    type: isAddGroup ? 'dropdown' : 'button',
                    icon: icon ? icon.getAttribute('class') : '',
                    label: button.textContent.trim(),
                    command: 'repeater-toolbar-' + button.dataset.repeaterCmd,
                    disabled: button.disabled || !this.canAdd,
                    menuitems: isAddGroup ? this.getGroupMenuItems() : false
                });
            });
        }

        // getGroupMenuItems lists the groups of the palette template as menu items
        getGroupMenuItems() {
            const template = this.element.querySelector(':scope > [data-group-palette-template]');
            if (!template) {
                return [];
            }

            const palette = document.createElement('template');
            palette.innerHTML = template.innerHTML;

            return Array.from(palette.content.querySelectorAll('[data-repeater-add]')).map((link) => {
                const icon = link.querySelector('.list-icon'),
                    title = link.querySelector('.title');

                return {
                    type: 'text',
                    label: title ? title.textContent.trim() : '',
                    icon: icon ? icon.getAttribute('class') : undefined,
                    command: 'repeater-toolbar-add-group:' + link.dataset.repeaterAddGroup
                };
            });
        }

        bindSorting() {
            this.sortableBody = this.element.querySelector(this.selectorSortable);

            if (!this.sortableBody) {
                return;
            }

            // Captured so the selection is ready before Sortable sees the press
            this.listen('pointerdown', this.onSortablePointerDown, true);

            loadSortable().then((Sortable) => {
                // The repeater may have left the page while SortableJS loaded
                if (!this.sortableBody) {
                    return;
                }

                this.sortable = Sortable.create(this.sortableBody, {
                    animation: 150,
                    multiDrag: true,
                    avoidImplicitDeselect: true,
                    handle: this.config.sortableHandle,
                    onEnd: this.proxy(this.onSortableEnd),

                    // Auto scroll plugin
                    forceAutoScrollFallback: true,
                    scrollSensitivity: 60,
                    scrollSpeed: 20
                });
            });
        }

        onSortableEnd(ev) {
            this.eventSortableOnEnd();
            this.triggerChange();
        }

        onSortablePointerDown(ev) {
            const handle = ev.target.closest(this.config.sortableHandle);

            if (handle && this.ownsElement(handle)) {
                this.syncSortableSelection();
            }
        }

        // syncSortableSelection matches multi-drag to the checked items
        syncSortableSelection() {
            if (!this.sortable) {
                return;
            }

            const checkedItems = this.getCheckedItems();

            this.sortableBody.querySelectorAll(':scope > .sortable-selected').forEach((item) => {
                if (!checkedItems.includes(item)) {
                    Sortable.utils.deselect(item);
                }
            });

            checkedItems.forEach((item) => Sortable.utils.select(item));
        }

        //
        // Delegated events
        //

        onElementClick(ev) {
            const commands = [
                ['[data-repeater-move-up]', this.clickMoveItemUp],
                ['[data-repeater-move-down]', this.clickMoveItemDown],
                ['[data-repeater-remove]', this.clickRemoveItem],
                ['[data-repeater-duplicate]', this.clickDuplicateItem],
                ['[data-repeater-cmd=add-group]', this.clickAddGroupButton],
                ['[data-repeater-cmd=add]', this.onAddItemButton]
            ];

            for (const [selector, handler] of commands) {
                const target = ev.target.closest(selector);
                if (target && this.ownsElement(target)) {
                    handler.call(this, ev, target);
                    return;
                }
            }
        }

        onElementChange(ev) {
            if (ev.target.matches('.repeater-header input[type=checkbox]') && this.ownsElement(ev.target)) {
                this.clickItemCheckbox(ev);
                return;
            }

            this.queueItemTitle(ev.target);
        }

        onElementInput(ev) {
            this.queueItemTitle(ev.target);
        }

        // queueItemTitle updates the item's title on the next frame
        queueItemTitle(el) {
            const item = this.findOwnItem(el);
            if (!item) {
                return;
            }

            this.pendingTitles = this.pendingTitles || new Set();
            this.pendingTitles.add(item);

            if (this.titleFrame) {
                return;
            }

            this.titleFrame = requestAnimationFrame(() => {
                const items = this.pendingTitles;
                this.titleFrame = null;
                this.pendingTitles = new Set();

                items.forEach((pending) => {
                    if (pending.isConnected) {
                        this.eventUpdateItemTitle(pending);
                    }
                });
            });
        }

        // findOwnItem returns this repeater's item, skipping nested ones
        findOwnItem(el) {
            if (!this.itemContainer) {
                return null;
            }

            let item = el.closest('.field-repeater-item');
            while (item && item.parentElement !== this.itemContainer) {
                item = item.parentElement ? item.parentElement.closest('.field-repeater-item') : null;
            }

            return item;
        }

        // refreshItemTitles updates every item's title
        refreshItemTitles() {
            if (!this.itemContainer) {
                return;
            }

            this.itemContainer.querySelectorAll(':scope > .field-repeater-item').forEach((item) => {
                this.eventUpdateItemTitle(item);
            });
        }

        onAjaxDone(ev) {
            if (ev.target.matches('[data-repeater-cmd=add]') && this.ownsElement(ev.target)) {
                this.onAddItemSuccess(ev);
            }
        }

        // ownsElement ignores elements of nested repeaters
        ownsElement(el) {
            return el.closest('.field-repeater') === this.element;
        }

        //
        // Items
        //

        clickItemCheckbox(ev) {
            const item = ev.target.closest('li'),
                checked = ev.target.checked;

            item.classList.toggle('is-checked', checked);

            if (!Sortable) {
                return;
            }

            if (checked) {
                Sortable.utils.select(item);
            }
            else {
                Sortable.utils.deselect(item);
            }
        }

        onShowItemMenu(ev) {
            const target = ev.target.closest('.repeater-item-dropdown');
            if (!target || !this.ownsElement(target)) {
                return;
            }

            const template = this.element.querySelector(':scope > [data-item-menu-template]'),
                item = target.closest('li'),
                dropdownList = target.querySelector('.menu');

            dropdownList.innerHTML = template.innerHTML;

            this.eventMenuFilter(item, dropdownList);

            if (this.toolbarBusy) {
                dropdownList.querySelectorAll('.menu-item').forEach((link) => link.classList.add('disabled'));
            }
        }

        clickRemoveItem(ev, target) {
            // Button is disabled
            if (target.classList.contains('disabled')) {
                return;
            }

            this.onRemoveItem(this.findItemFromTarget(target));
        }

        onRemoveItem(item) {
            const items = this.getCheckedItemsOrItem(item);

            const itemData = items.map((el) => ({
                repeater_index: el.dataset.repeaterIndex,
                repeater_group: el.dataset.repeaterGroup
            }));

            jax.request(this.element, this.config.removeHandler, {
                data: {
                    _repeater_items: itemData
                },
                confirm: this.config.removeConfirm,
                afterUpdate: () => {
                    this.onRemoveItemSuccess(items);
                }
            });
        }

        onRemoveItemSuccess(items) {
            items.forEach((item) => {
                // Deselect a removed item so multi-drag can't restore it
                if (Sortable) {
                    Sortable.utils.deselect(item);
                }

                item.remove();

                this.eventOnRemoveItem(item);

                this.countItems();
                this.triggerChange();
            });
        }

        clickDuplicateItem(ev, target) {
            // Button is disabled
            if (target.classList.contains('disabled')) {
                return;
            }

            this.toolbarBusy = true;

            const item = this.findItemFromTarget(target);
            this.eventOnDuplicateItem(item);
            this.onDuplicateItem(item);
        }

        onDuplicateItem(item) {
            jax.request(this.element, this.config.duplicateHandler, {
                data: {
                    _repeater_index: item.dataset.repeaterIndex,
                    _repeater_group: item.dataset.repeaterGroup
                },
                afterUpdate: (data) => {
                    this.toolbarBusy = false;
                    if (data.result) {
                        this.onDuplicateItemSuccess(item, data.result.duplicateIndex);
                    }
                    else {
                        this.eventOnErrorAddItem();
                    }
                }
            });
        }

        onDuplicateItemSuccess(item, duplicateIndex) {
            const sourceItem = this.findItemFromIndex(item.dataset.repeaterIndex),
                duplicateItem = this.findItemFromIndex(duplicateIndex);

            if (sourceItem && duplicateItem) {
                sourceItem.after(duplicateItem);
            }

            this.countItems();
            this.triggerChange();
            this.eventDuplicateOnEnd();
        }

        clickMoveItemUp(ev, target) {
            const item = this.findItemFromTarget(target),
                prevItem = item.previousElementSibling;

            if (prevItem) {
                prevItem.before(item);
            }

            this.onSortableEnd();
        }

        clickMoveItemDown(ev, target) {
            const item = this.findItemFromTarget(target),
                nextItem = item.nextElementSibling;

            if (nextItem) {
                nextItem.after(item);
            }

            this.onSortableEnd();
        }

        //
        // Add items
        //

        onAddItemButton(ev) {
            this.eventOnAddItem();
        }

        onAddItemSuccess(ev) {
            this.countItems();
            this.triggerChange();
        }

        clickAddGroupButton(ev, target) {
            // Prevent adding new items until the last one is finished
            if (target.classList.contains('jax-loading') || target.classList.contains('oc-loading')) {
                return;
            }

            const template = this.element.querySelector(':scope > [data-group-palette-template]');

            const popover = new Popover(target, {
                extraClass: 'repeater-palette-popover',
                content: template.innerHTML
            });

            popover.show();

            this.addGroupButton = target;

            // The popover mounts outside this element, so its clicks are routed here
            popover.element.addEventListener('click', (ev) => {
                const addLink = ev.target.closest('[data-repeater-add]');
                if (addLink) {
                    this.clickPaletteAddItem(ev, addLink);
                }
            });

            this.palettePopover = popover;
        }

        clickPaletteAddItem(ev, target) {
            // Fire from the repeater to inherit the parent form data
            if (this.palettePopover) {
                this.palettePopover.hide();
                this.palettePopover = null;
            }

            const request = this.requestAddGroupItem(target.dataset.repeaterAddGroup);

            // Prevent adding new items until the last one is finished
            const addButton = this.addGroupButton;
            if (request && addButton) {
                addButton.classList.add('oc-loading');
                request.finally(() => addButton.classList.remove('oc-loading')).catch(() => {});
            }
        }

        // requestAddGroupItem adds an item of the group, returning the request once it is sent
        requestAddGroupItem(group) {
            this.eventOnAddItem();

            // ajax:promise fires synchronously only when the request is actually sent
            let isSent = false;
            const onSent = (ev) => {
                isSent = isSent || ev.target === this.element;
            };

            this.element.addEventListener('ajax:promise', onSent);

            const request = jax.request(this.element, this.config.addHandler, {
                data: {
                    _repeater_group: group
                },
                afterUpdate: () => {
                    this.countItems();
                    this.triggerChange();
                }
            });

            this.element.removeEventListener('ajax:promise', onSent);

            return isSent ? request : null;
        }

        //
        // State
        //

        triggerChange() {
            this.togglePrompt();

            // Notify the change monitor and any field watchers
            this.element.dispatchEvent(new Event('change', { bubbles: true }));

            // Event
            this.eventOnChange();
        }

        togglePrompt() {
            if (this.config.minItems && this.config.minItems > 0) {
                this.canRemove = this.itemCount > this.config.minItems;
            }

            if (this.config.maxItems && this.config.maxItems > 0) {
                this.canAdd = this.itemCount < this.config.maxItems;
            }

            if (this.toolbar) {
                this.toolbar.style.display = this.canAdd ? '' : 'none';
            }

            this.extendExternalToolbar();

            const pointerInput = this.element.querySelector(':scope > [data-repeater-pointer-input]');
            if (pointerInput) {
                pointerInput.disabled = !!this.itemCount;
            }
        }

        getCollapseTitle(item) {
            let target = item;
            const titleFromAttr = this.getTitleFromAttribute(item),
                defaultText = this.config.defaultTitle || '',
                explicitText = item.dataset.itemTitle;

            let foundTitleFrom = false;

            // Group mode supplies explicit text
            if (explicitText && !titleFromAttr) {
                return explicitText;
            }

            // A specific title from attribute was provided
            if (titleFromAttr) {
                const titleFrom = item.querySelector('[data-field-name="' + titleFromAttr + '"]');
                if (titleFrom) {
                    target = titleFrom;
                    foundTitleFrom = true;
                }
            }

            // The title from attribute was not found
            if (explicitText && !foundTitleFrom) {
                return explicitText;
            }

            // Find anything within the target
            let result = '';
            const textInput = target.querySelector('input[type=text], select, textarea');

            if (textInput) {
                if (textInput.matches('select')) {
                    const option = textInput.options[textInput.selectedIndex];
                    result = option ? option.text : '';
                }
                else if (textInput.matches('textarea')) {
                    // Strip tags using an inert document so no markup is executed
                    result = (new DOMParser().parseFromString(String(textInput.value), 'text/html').body.textContent || '').substring(0, 255);
                }
                else {
                    result = textInput.value;
                }
            }
            else {
                // Look for an element with class 'form-control'
                const spanTextInput = target.querySelector('.form-control');
                if (spanTextInput) {
                    result = spanTextInput.textContent;
                }
            }

            return result ? result : (explicitText || defaultText);
        }

        getTitleFromAttribute(item) {
            if (this.config.titleFrom) {
                return this.config.titleFrom;
            }

            return item.dataset.titleFrom || null;
        }

        findItemFromIndex(itemIndex) {
            return this.itemContainer.querySelector(':scope > li[data-repeater-index="' + itemIndex + '"]');
        }

        findItemFromTarget(target) {
            return target.closest('.repeater-header').closest('li');
        }

        getCheckedItemsOrItem(item) {
            const items = this.getCheckedItems();

            if (!items.length) {
                return [item];
            }

            return items;
        }

        getCheckedItems() {
            return Array.from(this.element.querySelectorAll(this.selectorChecked))
                .map((checkbox) => checkbox.closest('li'));
        }

        countItems() {
            this.itemCount = this.itemContainer
                ? this.itemContainer.querySelectorAll(':scope > .field-repeater-item').length
                : 0;

            this.element.classList.toggle('repeater-empty', this.itemCount === 0);
        }

        //
        // Event Overrides
        //

        eventSortableOnEnd() {
        }

        eventOnChange() {
        }

        eventOnAddItem() {
        }

        eventOnRemoveItem() {
        }

        eventOnErrorAddItem() {
        }

        eventOnDuplicateItem(fromItem) {
        }

        eventDuplicateOnEnd() {
        }

        eventMenuFilter() {
        }

        eventUpdateItemTitle(item) {
        }
    }

    baseClasses.set(jax, RepeaterFormWidgetBase);

    return RepeaterFormWidgetBase;
}

// loadSortable imports SortableJS once, with MultiDrag mounted
function loadSortable() {
    if (!sortablePromise) {
        sortablePromise = import('../../vendor/sortablejs/sortable.esm.js').then((sortable) => {
            Sortable = sortable.Sortable;

            return Sortable;
        });
    }

    return sortablePromise;
}
