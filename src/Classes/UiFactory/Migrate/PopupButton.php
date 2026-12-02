<?php namespace Larajax\Ui\Classes\UiFactory\Migrate;

/**
 * PopupButton is the fluent popup button made by `Ui::popupButton()` when its label is the
 * first positional argument, and the second is the handler.
 *
 *     <?= Ui::popupButton('Import', 'onLoadImportForm')->keyboard(false)->primary() ?>
 *
 * @deprecated use named arguments, such as `Ui::popupButton(label: 'Import', handler: 'onLoadImportForm')`
 *
 * @method PopupButton ajaxHandler(string $ajaxHandler) ajaxHandler
 * @method PopupButton ajaxData(array $ajaxData) ajaxData
 * @method PopupButton size(string $size) size of the popup
 * @method PopupButton keyboard(bool $keyboard) keyboard can close the popup
 *
 * @package larajax\ui
 * @author Alexey Bobkov, Samuel Georges
 */
class PopupButton extends AjaxButton
{
    /**
     * buildAttributes
     */
    protected function buildAttributes(array $attr = []): array
    {
        $attr = parent::buildAttributes($attr);

        $attr['data-control'] = 'popup';

        // Popup uses data-handler
        unset($attr['data-request']);
        $attr['data-handler'] = $this->ajaxHandler;

        if ($this->size !== null) {
            $attr['data-size'] = $this->size;
        }

        if ($this->keyboard === false) {
            $attr['data-keyboard'] = 'false';
        }

        return $attr;
    }
}
