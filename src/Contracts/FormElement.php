<?php namespace Larajax\Ui\Contracts;

use Larajax\Ui\Element\Form\FieldDefinition;
use Larajax\Ui\Element\Form\FieldsetDefinition;

/**
 * FormElement
 *
 * @package larajax\ui
 * @author Alexey Bobkov, Samuel Georges
 */
interface FormElement
{
    /**
     * addFormField adds a field to the fieldset
     * @return \Larajax\Ui\Classes\FormField
     */
    public function addFormField(string $fieldName, ?string $label = null): FieldDefinition;

    /**
     * getFormFieldset returns the current fieldset definition
     */
    public function getFormFieldset(): FieldsetDefinition;

    /**
     * getFormContext returns the current form context, e.g. create, update
     */
    public function getFormContext();
}
