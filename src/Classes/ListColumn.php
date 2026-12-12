<?php namespace Larajax\Ui\Classes;

use October\Rain\Database\Model;
use October\Rain\Html\Helper as HtmlHelper;
use Larajax\Ui\Element\Lists\ColumnDefinition;

/**
 * ListColumn definition is a translation of the list column configuration
 *
 * @method $this valueFrom(string $valueFrom) valueFrom is a model attribute to use for the accessed value
 * @method $this displayFrom(string $displayFrom) displayFrom is a model attribute to use for the displayed value
 * @method $this defaults(string $defaults) defaults specifies a default value when value is empty
 * @method $this sqlSelect(string $sqlSelect) sqlSelect is a custom SQL for selecting this record display value, the `@` symbol is replaced with the table name.
 * @method $this relation(string $relation) Relation name, if this column represents a model relationship.
 * @method $this relationCount(bool $relationCount = true) Count mode to display the number of related records.
 * @method $this relationWith(string $relationWith) Eager load this dot-notated relation definition with the list query.
 * @method $this width(string $width) sets the column width, can be specified in percents (10%) or pixels (50px).
 * @method $this cssClass(string $cssClass) Specify a CSS class to attach to the list cell element.
 * @method $this headCssClass(string $headCssClass) Specify a CSS class to attach to the list header cell element.
 * @method $this format(string $format) Specify a format or style for the column value, such as a Date.
 * @method $this path(string $path) Specifies a path for partial-type fields.
 * @method $this sortableDefault(string|bool $sortableDefault) sortableDefault makes the field sorted by default, either as asc or desc, or false for neither.
 * @method $this valueTrans(bool $valueTrans = true) valueTrans determines if display values (model attributes) should be translated
 * @method $this tooltip(array|string $tooltip) tooltip to display next to the column header, as an array supports: title, placement, icon, isHtml
 * @method $this attributes(array $attributes) attributes to add to the link of a linkage column, such as a target.
 *
 * @package larajax\ui
 * @author Alexey Bobkov, Samuel Georges
 */
class ListColumn extends ColumnDefinition
{
    /**
     * __construct using old and new interface
     */
    public function __construct($config = [], $label = null)
    {
        // @deprecated old API
        if (!is_array($config)) {
            parent::__construct([
                'columnName' => $config,
                'label' => $label
            ]);

            return;
        }

        parent::__construct($config);
    }

    /**
     * initDefaultValues for this field
     */
    protected function initDefaultValues()
    {
        parent::initDefaultValues();

        $this
            ->valueTrans(true)
        ;
    }

    /**
     * evalConfig
     */
    public function evalConfig(array $config)
    {
        if (isset($config['select'])) {
            // @deprecated use below
            $this->sqlSelect($config['select']);
            // $this->sqlSelect(array_pull($config, 'select'));
        }

        if (isset($config['default'])) {
            $this->defaults($config['default']);
        }
    }

    /**
     * select
     */
    public function select($column)
    {
        $this->sqlSelect($column);
    }

    /**
     * getName returns a HTML valid name for the column name.
     * @return string
     */
    public function getName()
    {
        return HtmlHelper::nameToId($this->columnName);
    }

    /**
     * getId returns a value suitable for the column id property.
     * @param  string $suffix Specify a suffix string
     * @return string
     */
    public function getId($suffix = null)
    {
        $id = 'column';

        $id .= '-'.$this->columnName;

        if ($suffix) {
            $id .= '-'.$suffix;
        }

        return HtmlHelper::nameToId($id);
    }

    /**
     * getDisplayValue checks to see if display values (model attributes) should be translated,
     * and also escapes the value
     */
    public function getDisplayValue($value)
    {
        if ($this->valueTrans) {
            $translated = __($value);

            // A value named like a language file, such as "validation", translates to the whole file
            return e(is_string($translated) ? $translated : $value);
        }

        return e($value);
    }

    /**
     * getAlignClass returns the column specific alignment css class.
     * @return string
     */
    public function getAlignClass()
    {
        return $this->align ? 'list-cell-align-' . $this->align : '';
    }

    /**
     * useRelationCount
     */
    public function useRelationCount(): bool
    {
        if (!$this->relation) {
            return false;
        }

        // @deprecated use relationCount instead
        if (($value = $this->getConfig('useRelationCount')) !== null) {
            return $value;
        }

        return (bool) $this->relationCount;
    }

    /**
     * getValueFromData returns this columns value from a supplied data set, which can be
     * an array or a model or another generic collection.
     * @param mixed $data
     * @param mixed $default
     * @return mixed
     */
    public function getValueFromData($data, $default = null)
    {
        $columnName = $this->valueFrom ?: $this->columnName;

        return $this->getColumnNameFromData($columnName, $data, $default);
    }

    /**
     * Internal method to extract the value of a column name from a data set.
     * @param string $columnName
     * @param mixed $data
     * @param mixed $default
     * @return mixed
     */
    protected function getColumnNameFromData($columnName, $data, $default = null)
    {
        /*
         * Array column name, eg: column[key][key2][key3]
         */
        $keyParts = HtmlHelper::nameToArray($columnName);
        $result = $data;

        /*
         * Loop the column key parts and build a value.
         * To support relations only the last column should return the
         * relation value, all others will look up the relation object as normal.
         */
        foreach ($keyParts as $key) {
            if ($result instanceof Model && app('model.inspector')->hasRelation($result, $key)) {
                $result = $result->{$key};
            }
            else {
                if (is_array($result) && array_key_exists($key, $result)) {
                    $result = $result[$key];
                }
                elseif ($result instanceof Model) {
                    $result = $result->getAttribute($key);
                    if ($result === null) {
                        return $default;
                    }
                }
                elseif (!isset($result->{$key})) {
                    return $default;
                }
                else {
                    $result = $result->{$key};
                }
            }
        }

        return $result;
    }
}
