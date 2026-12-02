<?php namespace Larajax\Ui\Classes\UiFactory\Migrate;

use Larajax\Ui\Facades\Ui;
use Larajax\Ui\Classes\ViewComponent;

/**
 * Callout is the fluent callout made by `Ui::callout()` when its body is the first positional
 * argument, or when it has no arguments.
 *
 *     <?= Ui::callout(function() { ?>
 *         <p>There is something missing here.</p>
 *     <?php })->warning()->label('Heads up') ?>
 *
 * With no arguments, `slot()` hands over to the callout component, so `Ui::callout()->slot()`
 * captures the body up to `Ui::end()` as it does when called with named arguments.
 *
 * @deprecated use named arguments, such as `Ui::callout(label: 'Heads up', warning: true)->slot()`
 *
 * @method Callout type(string $type) type
 * @method Callout icon(string|bool $icon) icon class, true for the type's icon from the icon pack, or false for none
 * @method Callout label(string $label) label
 * @method Callout comment(string $comment) comment
 * @method Callout commentHtml(string $commentHtml) commentHtml
 * @method Callout cssClass(string $cssClass) cssClass
 * @method Callout action(mixed $action) action
 *
 * @package larajax\ui
 * @author Alexey Bobkov, Samuel Georges
 */
class Callout extends UiElement
{
    /**
     * initDefaultValues override method
     */
    protected function initDefaultValues()
    {
        $this->type('info')->icon(true);
    }

    /**
     * render the element
     */
    public function render(): callable
    {
        return function() { ?>

            <div class="<?= e($this->buildCssClass()) ?>">
                <?php if ($this->action): ?>
                    <div class="action">
                        <?= $this->action ?>
                    </div>
                <?php endif ?>
                <?php if ($this->hasHeader()): ?>
                    <div class="header">
                        <?php if ($iconKey = $this->getIconKey()): ?>
                            <div class="custom-icon">
                                <?= Ui::icon($iconKey) ?>
                            </div>
                        <?php endif ?>
                        <?php if ($this->label): ?>
                            <h3><?= $this->label ?></h3>
                        <?php endif ?>
                        <?php if ($this->commentHtml): ?>
                            <?= $this->commentHtml ?>
                        <?php elseif ($this->comment): ?>
                            <p><?= $this->comment ?></p>
                        <?php endif ?>
                    </div>
                <?php endif ?>
                <?php if ($this->body): ?>
                    <div class="content">
                        <?= $this->renderBody($this->body) ?>
                    </div>
                <?php endif ?>
            </div>

        <?php };
    }

    /**
     * slot captures content up to `Ui::end()` with the callout component, from the values set so far
     */
    public function slot(string $name = 'default'): void
    {
        $theme = $this->getTheme();

        (new ViewComponent('callout', [
            'label' => (string) $this->label,
            'comment' => (string) ($this->commentHtml ?: $this->comment),
            'commentHtml' => (bool) $this->commentHtml,
            'success' => $theme === 'success',
            'warning' => $theme === 'warning',
            'danger' => $theme === 'danger',
            'icon' => $this->icon ?? true,
        ], array_filter(['class' => $this->cssClass])))->slot($name);
    }

    /**
     * buildCssClass
     */
    protected function buildCssClass(): string
    {
        $css = [];
        $css[] = 'callout fade show';
        $css[] = 'callout-'.$this->type;

        if (!$this->icon || !$this->hasHeader()) {
            $css[] = 'no-icon';
        }

        if (is_string($this->icon)) {
            $css[] = 'has-custom-icon';
        }

        if (!$this->label) {
            $css[] = 'no-title';
        }

        if (!$this->comment) {
            $css[] = 'no-subheader';
        }

        $css[] = $this->cssClass;

        return implode(' ', array_filter($css));
    }

    /**
     * getIconKey returns the icon shown in the header, the custom icon or the icon pack's one for the type
     */
    protected function getIconKey(): ?string
    {
        if (is_string($this->icon)) {
            return $this->icon;
        }

        if (!$this->icon) {
            return null;
        }

        return 'callout.'.$this->getTheme();
    }

    /**
     * getTheme returns the type as one of the callout themes
     */
    protected function getTheme(): string
    {
        return in_array($this->type, ['success', 'warning', 'danger']) ? $this->type : 'info';
    }

    /**
     * hasHeader
     */
    protected function hasHeader(): bool
    {
        return $this->label || $this->comment || $this->commentHtml;
    }

    /**
     * success
     */
    public function success(): static
    {
        $this->type('success');
        return $this;
    }

    /**
     * danger
     */
    public function danger(): static
    {
        $this->type('danger');
        return $this;
    }

    /**
     * warning
     */
    public function warning(): static
    {
        $this->type('warning');
        return $this;
    }

    /**
     * tip
     */
    public function tip(): static
    {
        $this->type('info');
        return $this;
    }
}
