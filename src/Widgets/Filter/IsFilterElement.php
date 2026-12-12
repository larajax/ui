<?php namespace Larajax\Ui\Widgets\Filter;

use Larajax\Ui\Classes\FilterScope;
use Larajax\Ui\Element\Filter\ScopeDefinition;

/**
 * IsFilterElement defines all methods to satisfy the FilterElement contract
 *
 * @see \Larajax\Ui\Contracts\FilterElement
 * @package larajax\ui
 * @author Alexey Bobkov, Samuel Georges
 */
trait IsFilterElement
{
    /**
     * defineScope adds a scope to the filter element
     * @return FilterScope
     */
    public function defineScope(?string $scopeName = null, ?string $label = null): ScopeDefinition
    {
        $scopeObj = new FilterScope([
            'scopeName' => $scopeName,
            'label' => $label,
            'arrayName' => $this->arrayName,
            'idPrefix' => $this->getId()
        ]);

        $this->allScopes[$scopeName] = $scopeObj;

        return $scopeObj;
    }
}
