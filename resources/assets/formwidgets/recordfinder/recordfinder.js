/*
 * RecordFinder control
 *
 * Data attributes:
 * - data-control="recordfinder" - enables the control on an element
 *
 * JavaScript API:
 * jax.fetchControl(element, 'recordfinder')
 */
'use strict';

import { Popup } from '../../controls/popup/popup.js';
import { LoadIndicator } from '../../controls/load-indicator/load-indicator.js';

export function registerRecordFinder(jax) {
    jax.registerControl('recordfinder', class extends jax.ControlBase {
        init() {
            this.config = Object.assign({
                refreshHandler: null,
                addHandler: null,
                dataLocker: null
            }, this.config);
        }

        connect() {
            this.listen('dblclick', this.onDoubleClick);
        }

        disconnect() {
        }

        onDoubleClick(ev) {
            if (ev.target.closest('button')) {
                return;
            }

            const findButton = this.element.querySelector('.toolbar-find-button');
            if (findButton) {
                findButton.click();
            }
        }

        updateRecord(linkEl, recordId) {
            if (!this.config.dataLocker) {
                return;
            }

            // Selector name must be used because by the time success runs
            // - this.config will be disposed
            // - locker element will be replaced
            var locker = this.config.dataLocker;

            document.querySelector(locker).value = recordId;

            LoadIndicator.show(this.element, { opaque: true });
            jax.request(this.element, this.config.refreshHandler, {
                afterUpdate: function() {
                    var lockerEl = document.querySelector(locker);
                    if (lockerEl) {
                        lockerEl.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }
            });

            var popup = Popup.getInstance(linkEl.closest('.recordfinder-popup'));
            if (popup) {
                popup.hide();
            }
        }

        addCheckedRecords(buttonEl) {
            if (!this.config.addHandler) {
                return;
            }

            // Checked keys are sent explicitly since the parent form may contain other lists
            const popupEl = buttonEl.closest('.recordfinder-popup'),
                listEl = popupEl ? popupEl.querySelector('.control-list') : null,
                listControl = listEl ? jax.fetchControl(listEl, 'listwidget') : null,
                checkedKeys = listControl ? listControl.getAllChecked() : [];

            // Selector must be used because this element is replaced by the update
            const fieldSelector = '#' + this.element.id;

            jax.request(buttonEl, this.config.addHandler, {
                data: { recordfinder_checked: checkedKeys },
                flash: true,
                afterUpdate: function(data, responseCode) {
                    // An error shown as a flash message also runs the update, so keep the popup open
                    if (responseCode >= 400) {
                        return;
                    }

                    var popup = popupEl ? Popup.getInstance(popupEl) : null;
                    if (popup) {
                        popup.hide();
                    }

                    var fieldEl = document.querySelector(fieldSelector);
                    if (fieldEl) {
                        fieldEl.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }
            });
        }
    });
}
