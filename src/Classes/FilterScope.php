<?php namespace Larajax\Ui\Classes;

use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Lang;
use October\Rain\Html\Helper as HtmlHelper;
use Larajax\Ui\Element\Filter\ScopeDefinition;
use Illuminate\Support\Collection;
use October\Rain\Exception\SystemException;

/**
 * FilterScope is a translation of the filter scope configuration
 *
 * @method $this arrayName(string $arrayName) arrayName if the scope element names should be contained in an array.
 * @method $this idPrefix(string $prefix) idPrefix to the scope identifier so it can be totally unique.
 * @method $this modelScope(string $modelScope) modelScope is a model scope method, or Class::method, that applies the scope value to the query.
 *
 * @package larajax\ui
 * @author Alexey Bobkov, Samuel Georges
 */
class FilterScope extends ScopeDefinition
{
    /**
     * getOptionsFromModel looks at the model for defined options.
     */
    public function getOptionsFromModel($model, $scopeOptions)
    {
        // Method name
        if (is_string($scopeOptions)) {
            $scopeOptions = $this->getOptionsFromModelAsString($model, $scopeOptions);
        }

        // Cast collections to array
        if ($scopeOptions instanceof Collection) {
            $scopeOptions = $scopeOptions->all();
        }

        // Always be an array
        if ($scopeOptions === null) {
            return $scopeOptions = [];
        }

        return $scopeOptions;
    }

    /**
     * getOptionsFromModelAsString where options are an explicit method reference
     */
    protected function getOptionsFromModelAsString($model, string $methodName)
    {
        // Calling via ClassName::method
        if (
            strpos($methodName, '::') !== false &&
            ($staticMethod = explode('::', $methodName)) &&
            count($staticMethod) === 2 &&
            is_callable($staticMethod)
        ) {
            $scopeOptions = $staticMethod($model, $this);

            if (!is_array($scopeOptions)) {
                throw new SystemException(Lang::get("The static method ':method()' on :class does not return a valid options array.", [
                    'class' => $staticMethod[0],
                    'method' => $staticMethod[1]
                ]));
            }
        }
        // Calling via $model->method
        else {
            if (!$this->objectMethodExists($model, $methodName)) {
                throw new SystemException(Lang::get("The model class :model must define a method :method() returning options for the ':filter' filter.", [
                    'model' => get_class($model),
                    'method' => $methodName,
                    'filter' => $this->fieldName
                ]));
            }

            $scopeOptions = $model->$methodName($this);
        }

        return $scopeOptions;
    }

    /**
     * applyScopeMethodToQuery
     */
    public function applyScopeMethodToQuery($query, $methodName = null)
    {
        if (!$methodName) {
            $methodName = $this->modelScope;
        }

        // Calling via ClassName::method
        if (
            is_string($methodName) &&
            strpos($methodName, '::') !== false &&
            ($staticMethod = explode('::', $methodName)) &&
            count($staticMethod) === 2 &&
            is_callable($staticMethod)
        ) {
            $methodName = $staticMethod;
        }

        // Calling via query builder
        if (is_string($methodName)) {
            $query->$methodName($this);
        }
        // Calling via callable
        else {
            $methodName($query, $this);
        }
    }

    /**
     * getName returns a value suitable for the scope name property.
     * @param  string $arrayName
     * @return string
     */
    public function getName($arrayName = null)
    {
        if ($arrayName === null) {
            $arrayName = $this->arrayName;
        }

        if ($arrayName) {
            return $arrayName.'['.implode('][', HtmlHelper::nameToArray($this->scopeName)).']';
        }

        return $this->scopeName;
    }

    /**
     * getId returns a value suitable for the scope id property.
     */
    public function getId($suffix = null)
    {
        $id = 'scope';
        $id .= '-'.$this->scopeName;

        if ($suffix) {
            $id .= '-'.$suffix;
        }

        if ($this->idPrefix) {
            $id = $this->idPrefix . '-' . $id;
        }

        return HtmlHelper::nameToId($id);
    }

    /**
     * getDefaultScopeValue returns a fully qualified scope default value
     */
    public function getDefaultScopeValue()
    {
        $defaults = $this->defaults;
        if ($defaults === null) {
            return null;
        }

        // Basic value
        if (is_scalar($defaults)) {
            return ['value' => $defaults];
        }

        // Invalid value
        if (!is_array($defaults)) {
            return null;
        }

        // Numerical array
        if (Arr::isList($defaults)) {
            return ['value' => $defaults];
        }

        // Associative array
        return $defaults;
    }

    /**
     * objectMethodExists is an internal helper for method existence checks.
     * @param  object $object
     * @param  string $method
     */
    protected function objectMethodExists($object, $method): bool
    {
        if (method_exists($object, 'methodExists')) {
            return $object->methodExists($method);
        }

        return method_exists($object, $method);
    }
}
