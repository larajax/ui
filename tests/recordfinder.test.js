import { afterEach, beforeAll, describe, expect, test } from 'bun:test';
import { Popup, registerPopup } from '../resources/assets/controls/popup/popup.js';
import { registerRecordFinder } from '../resources/assets/formwidgets/recordfinder/recordfinder.js';
import { registerAjax } from '../resources/assets/ajax.js';

function makeFakeJax() {
    class ControlBase {
        constructor(element) {
            this.element = element;
            this.config = {};

            for (const attr of element.attributes) {
                if (attr.name.startsWith('data-')) {
                    const key = attr.name.slice(5).replace(/-([a-z])/g, (match, letter) => letter.toUpperCase());
                    this.config[key] = attr.value;
                }
            }
        }

        listen(eventName, handler) {
            this.element.addEventListener(eventName, handler.bind(this));
        }
    }

    return {
        controls: new Map(),
        requests: [],
        ControlBase,
        registerControl(id, control) {
            this.controls.set(id, control);
        },
        request(element, handler, options) {
            this.requests.push({ element, handler, options });
        },
        fetchControl(element, id) {
            return element && element.controls ? element.controls[id] || null : null;
        },
        parseJSON(value) {
            return new Function('return ' + value)();
        },
        values(form) {
            return Object.fromEntries(new FormData(form).entries());
        },
        Events: {
            dispatch(name, { target = document, detail = {} } = {}) {
                target.dispatchEvent(new CustomEvent(name, { bubbles: true, cancelable: true, detail }));
            }
        }
    };
}

let jax;

beforeAll(() => {
    jax = makeFakeJax();
    registerPopup(jax);
    registerRecordFinder(jax);
    registerAjax(jax);
});

afterEach(() => {
    document.body.innerHTML = '';
    jax.requests = [];
});

function connectFinder() {
    document.body.innerHTML = `
        <form>
            <div id="finder" data-control="recordfinder" data-refresh-handler="formOwner::onRefresh" data-add-handler="formOwner::onAddRecords" data-data-locker="#locker">
                <button type="button" class="toolbar-find-button">Select</button>
                <span class="record-item"><button type="button" class="record-remove-button">Remove</button></span>
                <input type="hidden" name="owner" id="locker" value="">
            </div>
        </form>
    `;

    const element = document.getElementById('finder');
    const control = new (jax.controls.get('recordfinder'))(element);
    control.init();
    control.connect();

    return { element, control };
}

describe('record finder', () => {
    test('picking a record fills the locker, refreshes the field and closes the popup', () => {
        const { element, control } = connectFinder();
        const popup = Popup.open({ content: '<div class="recordfinder-popup"><table><tr id="row"><td>Row</td></tr></table></div>' });
        const container = popup.container;
        let changed = false;
        document.addEventListener('change', (ev) => { changed = ev.target.id === 'locker'; });

        control.updateRecord(document.getElementById('row'), '42');

        expect(document.getElementById('locker').value).toBe('42');
        expect(jax.requests).toHaveLength(1);
        expect(jax.requests[0].element).toBe(element);
        expect(jax.requests[0].handler).toBe('formOwner::onRefresh');
        expect(element.classList.contains('in-progress')).toBe(true);
        expect(container.classList.contains('show')).toBe(false);
        expect(container.isConnected).toBe(false);

        jax.requests[0].options.afterUpdate();
        expect(changed).toBe(true);
    });

    test('double clicking the field opens the finder', () => {
        const { element } = connectFinder();
        let clicked = false;
        element.querySelector('.toolbar-find-button').addEventListener('click', () => { clicked = true; });

        element.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));

        expect(clicked).toBe(true);
    });

    test('double clicking a button in the field does not open the finder', () => {
        const { element } = connectFinder();
        let clicked = false;
        element.querySelector('.toolbar-find-button').addEventListener('click', () => { clicked = true; });

        element.querySelector('.record-remove-button').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));

        expect(clicked).toBe(false);
    });

    test('adding the checked rows sends their keys, then closes the popup and signals a change', () => {
        const { element, control } = connectFinder();
        const popup = Popup.open({ content: '<div class="recordfinder-popup"><div class="control-list"></div><button type="button" id="add">Add Selected</button></div>' });
        const container = popup.container;
        document.querySelector('.recordfinder-popup .control-list').controls = {
            listwidget: { getAllChecked: () => ['3', '1'] }
        };
        let changed = false;
        element.addEventListener('change', () => { changed = true; });

        control.addCheckedRecords(document.getElementById('add'));

        expect(jax.requests).toHaveLength(1);
        expect(jax.requests[0].element).toBe(document.getElementById('add'));
        expect(jax.requests[0].handler).toBe('formOwner::onAddRecords');
        expect(jax.requests[0].options.data).toEqual({ recordfinder_checked: ['3', '1'] });
        expect(jax.requests[0].options.flash).toBe(true);
        expect(container.isConnected).toBe(true);

        jax.requests[0].options.afterUpdate({}, 200);
        expect(container.isConnected).toBe(false);
        expect(changed).toBe(true);
    });

    test('a refused add keeps the popup open and the field unchanged', () => {
        const { element, control } = connectFinder();
        const popup = Popup.open({ content: '<div class="recordfinder-popup"><button type="button" id="add">Add Selected</button></div>' });
        let changed = false;
        element.addEventListener('change', () => { changed = true; });

        control.addCheckedRecords(document.getElementById('add'));
        jax.requests[0].options.afterUpdate({}, 400);

        expect(popup.container.isConnected).toBe(true);
        expect(changed).toBe(false);
    });

    test('adding with no list sends no keys', () => {
        const { control } = connectFinder();
        Popup.open({ content: '<div class="recordfinder-popup"><button type="button" id="add">Add Selected</button></div>' });

        control.addCheckedRecords(document.getElementById('add'));

        expect(jax.requests[0].options.data).toEqual({ recordfinder_checked: [] });
    });
});

describe('parent form data', () => {
    test('a form marked with data-request-parent-form sends the parent form state', () => {
        document.body.innerHTML = `
            <div data-request-data="section: 'main'">
                <form id="parent-form">
                    <input name="name" value="Ada">
                    <div data-request-data="mode: 'edit'">
                        <div id="parent"></div>
                    </div>
                </form>
            </div>
            <form data-request-parent-form="#parent">
                <input name="search" value="term">
                <button id="trigger"></button>
            </form>
        `;

        const context = { el: document.getElementById('trigger'), options: { data: { page: 2 } } };
        document.getElementById('trigger').dispatchEvent(new CustomEvent('ajax:setup', { bubbles: true, detail: { context } }));

        expect(context.options.data).toEqual({ name: 'Ada', section: 'main', mode: 'edit', page: 2 });
    });

    test('other forms are left alone', () => {
        document.body.innerHTML = '<form><button id="trigger"></button></form>';

        const context = { el: document.getElementById('trigger'), options: { data: { page: 2 } } };
        document.getElementById('trigger').dispatchEvent(new CustomEvent('ajax:setup', { bubbles: true, detail: { context } }));

        expect(context.options.data).toEqual({ page: 2 });
    });
});
