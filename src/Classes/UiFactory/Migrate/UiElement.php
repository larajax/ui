<?php namespace Larajax\Ui\Classes\UiFactory\Migrate;

use Closure;
use Larajax\Ui\Element\ElementBase;
use October\Rain\Html\HtmlBuilder;
use Illuminate\Contracts\Support\Htmlable;

/**
 * UiElement is the base of the fluent elements that the Ui factory makes when it is called
 * with positional arguments.
 *
 *     <?= Ui::button('Save')->primary() ?>
 *
 * @deprecated use named arguments, such as `Ui::button(label: 'Save', primary: true)`
 *
 * @package larajax\ui
 * @author Alexey Bobkov, Samuel Georges
 */
abstract class UiElement extends ElementBase implements Htmlable
{
    /**
     * __construct with an optional body, as a string, closure or element
     */
    public function __construct($body = null, array $config = [])
    {
        if (
            is_string($body) ||
            $body instanceof Closure ||
            $body instanceof UiElement
        ) {
            $this->body($body);
        }

        parent::__construct($config);
    }

    /**
     * render returns a closure that prints the element
     */
    abstract public function render(): callable;

    /**
     * renderBody is a helper for dealing with mixed body types
     */
    protected function renderBody($body): string
    {
        if (is_callable($body)) {
            return (string) ($body)();
        }

        if (is_array($body)) {
            $out = '';

            foreach ($body as $el) {
                $out .= is_callable($el) ? (string) ($el)() : (string) $el;
            }

            return $out;
        }

        return (string) $body;
    }

    /**
     * renderAttributes returns HTML attributes, where true prints the name alone and an array is JSON
     */
    protected function renderAttributes(array $attributes): string
    {
        return (new HtmlBuilder)->attributes($attributes);
    }

    /**
     * renderAsString
     */
    public function renderAsString(): string
    {
        ob_start();
        $this->render()();
        return ob_get_clean();
    }

    /**
     * toHtml renders the element as raw HTML for Htmlable consumers (e.g. Blade {{ }})
     */
    public function toHtml(): string
    {
        return $this->renderAsString();
    }

    /**
     * __toString
     */
    public function __toString()
    {
        return $this->renderAsString();
    }
}
