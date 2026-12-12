<?php namespace Larajax\Ui\Element\Filter;

use Larajax\Ui\Element\ElementBase;
use Larajax\Ui\Element\OptionDefinition;

/**
 * ScopeDefinition
 *
 * @method $this useConfig(array $config) useConfig applies the supplied configuration
 * @method $this scopeName(string $name) scopeName for this scope
 * @method $this label(string $label) label for this scope
 * @method $this shortLabel(string $shortLabel) shortLabel used in list headers
 * @method $this value(mixed $value) current value for this scope
 * @method $this nameFrom(string $column) nameFrom model attribute to use for the display name
 * @method $this valueFrom(mixed $value) valueFrom model attribute to use for the source value
 * @method $this descriptionFrom(string $column) descriptionFrom column to use for the description
 * @method $this options(mixed $options) options for the scope
 * @method $this dependsOn(array $scopes) dependsOn other scopes, when the other scopes are modified, this scope will update
 * @method $this context(string $context) context visibility of this scope
 * @method $this defaults(mixed $value) default value for the scope
 * @method $this conditions(string $sql) conditions to apply in raw SQL format
 * @method $this scope(string $method) scope method for the model
 * @method $this cssClass(string $class) cssClass to attach to the scope container
 * @method $this emptyOption(string $label) emptyOption label for intentionally selecting an empty value (optional)
 * @method $this disabled(bool $value = true) disabled setting for the scope
 * @method $this order(int $order) order number when displaying
 * @method $this after(string $after) after places this scope after another existing scope name using the display order (+1)
 * @method $this before(string $before) before places this scope before another existing scope name using the display order (-1)
 *
 * @package larajax\ui
 * @author Alexey Bobkov, Samuel Georges
 */
class ScopeDefinition extends ElementBase
{
    /**
     * initDefaultValues for this scope
     */
    protected function initDefaultValues()
    {
        $this
            ->displayAs('group')
            ->nameFrom('name')
            ->disabled(false)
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
     * displayAs type for this scope. Supported modes are:
     * - group - filter by a group of IDs. Default.
     * - checkbox - filter by a simple toggle switch.
     * @return $this
     */
    public function displayAs(string $type): ScopeDefinition
    {
        $this->type($type);

        return $this;
    }

    /**
     * hasOptions returns true if options have been specified
     */
    public function hasOptions(): bool
    {
        return $this->options !== null &&
            (is_array($this->options) || is_callable($this->options));
    }

    /**
     * options get/set for dropdowns, radio lists and checkbox lists
     * @return array|self
     */
    public function options($value = null)
    {
        if ($value === null) {
            if (is_array($this->options)) {
                return $this->options;
            }

            if (is_callable($this->options)) {
                $callable = $this->options;
                return $callable();
            }

            return [];
        }

        $this->config['options'] = $value;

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
     * setScopeValue and merge the values as config
     */
    public function setScopeValue($value)
    {
        if (is_array($value)) {
            $this->config = array_merge($this->config, $value);
        }

        $this->scopeValue($value);
    }
}
