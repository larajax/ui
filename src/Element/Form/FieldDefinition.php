<?php namespace Larajax\Ui\Element\Form;

use Larajax\Ui\Element\ElementBase;
use Larajax\Ui\Element\OptionDefinition;

/**
 * FieldDefinition
 *
 * @method $this useConfig(array $config) useConfig applies the supplied configuration
 * @method $this fieldName(string $name) fieldName for this field
 * @method $this label(string $label) label for this field
 * @method $this value(mixed $value) value for the form field
 * @method $this valueFrom(string $valueFrom) valueFrom model attribute to use for the display value.
 * @method $this defaults(mixed $defaults) defaults specifies a default value for supported fields.
 * @method $this defaultFrom(string $defaultFrom) defaultFrom model attribute to use for the default value.
 * @method $this type(string $type) type for display mode, eg: text, textarea
 * @method $this autoFocus(bool $autoFocus = true) autoFocus flags the field to be focused on load.
 * @method $this readOnly(bool $readOnly = true) readOnly specifies if the field is read-only or not.
 * @method $this disabled(bool $disabled = true) disabled specifies if the field is disabled or not.
 * @method $this hidden(bool $hidden = true) hidden defines the field without ever displaying it
 * @method $this tab(string $tab) tab this field belongs to
 * @method $this span(string $span = 'full', string $spanClass = '') span specifies the field size and side, eg: auto, left, right, full
 * @method $this spanClass(string $spanClass) spanClass is used by the row span type for a custom css class
 * @method $this size(string $size) size for the field, eg: tiny, small, large, huge, giant
 * @method $this options(array|callable $options) options available
 * @method $this comment(string $comment) comment for the form field
 * @method $this commentAbove(string $comment) commentAbove the form field
 * @method $this commentHtml(bool $commentHtml = true) commentHtml if the comment is in HTML format
 * @method $this placeholder(string $placeholder) placeholder to display when there is no value supplied
 * @method $this order(int $order) order number when displaying
 *
 * @property string $type type for display mode, eg: text, textarea
 * @property mixed $value value for the form field
 * @property bool $readOnly readOnly specifies if the field is read-only or not
 * @property bool $disabled disabled specifies if the field is disabled or not
 * @property string $span span specifies the field size and side, eg: auto, left, right, full
 * @property string $size size for the field, eg: tiny, small, large, huge, giant
 *
 * @package larajax\ui
 * @author Alexey Bobkov, Samuel Georges
 */
class FieldDefinition extends ElementBase
{
    /**
     * @var callable optionsCallback
     */
    protected $optionsCallback;

    /**
     * initDefaultValues for this field
     */
    protected function initDefaultValues()
    {
        $this
            ->hidden(false)
            ->autoFocus(false)
            ->readOnly(false)
            ->disabled(false)
            ->displayAs('text')
            ->span('full')
            ->size('large')
            ->commentPosition('below')
            ->commentHtml(false)
            ->spanClass('')
            ->comment('')
            ->placeholder('')
            ->order(-1)
        ;
    }

    /**
     * useConfig
     * @return $this
     */
    public function useConfig(array $config): ElementBase
    {
        parent::useConfig($config);

        // The config default proxies to defaults
        if (array_key_exists('default', $this->config)) {
            $this->defaults($this->config['default']);
        }

        return $this;
    }

    /**
     * displayAs type for this field
     * @return $this
     */
    public function displayAs(string $type): FieldDefinition
    {
        $this->type($type);

        return $this;
    }

    /**
     * span sets a side of the field on a form
     * @return $this
     */
    public function span(string $value = 'full', string $spanClass = ''): FieldDefinition
    {
        $this->span = $value;

        $this->spanClass = $spanClass;

        return $this;
    }

    /**
     * hasOptions returns true if options have been specified
     */
    public function hasOptions(): bool
    {
        if ($this->optionsCallback !== null) {
            return true;
        }

        if ($this->options !== null && is_array($this->options)) {
            return true;
        }

        return false;
    }

    /**
     * options get/set for dropdowns, radio lists and checkbox lists
     * @return array|self
     */
    public function options($value = null)
    {
        // get
        if ($value === null) {
            if ($this->optionsCallback !== null) {
                $callable = $this->optionsCallback;
                return $callable();
            }

            if (is_array($this->options)) {
                return $this->options;
            }

            return [];
        }

        // set
        if (is_callable($value)) {
            $this->optionsCallback = $value;
        }
        else {
            $this->options = $value;
        }

        return $this;
    }

    /**
     * optionsDefinition
     */
    public function asOptionsDefinition($options = null)
    {
        if ($options === null) {
            $options = $this->options();
        }

        $result = [];

        foreach ($options as $value => $option) {
            $result[$value] = (new OptionDefinition)->useOptionConfig($value, $option);
        }

        return $result;
    }

    /**
     * matchesContext returns true if the field matches the supplied context
     */
    public function matchesContext($context): bool
    {
        if ($context === '*' || $this->context === null) {
            return true;
        }

        return in_array($context, (array) $this->context);
    }
}
