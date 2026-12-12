<?php namespace Larajax\Ui\Widgets\Form;

use Larajax\Ui\Classes\FormTabs;
use Larajax\Ui\Classes\FormField;
use Larajax\Ui\Element\Form\FieldDefinition;
use Larajax\Ui\Element\Form\FieldsetDefinition;
use October\Rain\Exception\SystemException;

/**
 * IsFormElement defines all methods to satisfy the FormElement contract
 *
 * @see \Larajax\Ui\Contracts\FormElement
 * @package larajax\ui
 * @author Alexey Bobkov, Samuel Georges
 */
trait IsFormElement
{
    /**
     * @var FieldsetDefinition|null activeTabSection where fields are currently being added
     */
    protected $activeTabSection = null;

    /**
     * addFormField adds a field to the fieldset
     * @return FormField
     */
    public function addFormField(string $fieldName, ?string $label = null): FieldDefinition
    {
        if ($this->activeTabSection === null) {
            throw new SystemException("The addFormField method should be called when defining fields inside a model. Try using addField, addTabField or addSecondaryTabField instead.");
        }

        $fieldObj = new FormField([
            'fieldName' => $fieldName,
            'label' => $label,
            'arrayName' => $this->arrayName,
            'idPrefix' => $this->getId()
        ]);

        $this->allFields[$fieldName] = $fieldObj;

        $this->activeTabSection->addField($fieldName, $fieldObj);

        return $fieldObj;
    }

    /**
     * getFormFieldset returns the current fieldset definition
     */
    public function getFormFieldset(): FieldsetDefinition
    {
        return $this->activeTabSection;
    }

    /**
     * getFormContext returns the current form context
     */
    public function getFormContext()
    {
        return $this->getContext();
    }

    /**
     * inActiveTabSection
     */
    public function inActiveTabSection($inSection, callable $callback)
    {
        switch (strtolower($inSection)) {
            case FormTabs::SECTION_PRIMARY:
                $this->activeTabSection = $this->allTabs->primary;
                break;
            case FormTabs::SECTION_SECONDARY:
                $this->activeTabSection = $this->allTabs->secondary;
                break;
            default:
                $this->activeTabSection = $this->allTabs->outside;
                break;
        }

        $callback();

        $this->activeTabSection = null;
    }

    /**
     * addFieldsFromModel from the model
     */
    protected function addFieldsFromModel(?string $inSection = null)
    {
        if ($this->isNested || !$this->model) {
            return;
        }

        switch (strtolower((string) $inSection)) {
            case FormTabs::SECTION_PRIMARY:
                $this->activeTabSection = $this->allTabs->primary;
                $modelMethod = 'definePrimaryFormFields';
                break;
            case FormTabs::SECTION_SECONDARY:
                $this->activeTabSection = $this->allTabs->secondary;
                $modelMethod = 'defineSecondaryFormFields';
                break;
            default:
                $this->activeTabSection = $this->allTabs->outside;
                $modelMethod = 'defineFormFields';
                break;
        }

        if (method_exists($this->model, $modelMethod)) {
            $this->model->$modelMethod($this);
        }

        $this->activeTabSection = null;
    }
}
