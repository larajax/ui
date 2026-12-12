<?php namespace Larajax\Ui\Widgets\Lists;

use Larajax\Ui\Classes\ListColumn;
use Larajax\Ui\Element\Lists\ColumnDefinition;

/**
 * IsListElement defines all methods to satisfy the ListElement contract
 *
 * @see \Larajax\Ui\Contracts\ListElement
 * @package larajax\ui
 * @author Alexey Bobkov, Samuel Georges
 */
trait IsListElement
{
    /**
     * defineColumn adds a column to the list element
     * @return ListColumn
     */
    public function defineColumn(string $columnName, ?string $label = null): ColumnDefinition
    {
        return $this->allColumns[$columnName] = new ListColumn([
            'columnName' => $columnName,
            'label' => $label
        ]);
    }

    /**
     * addColumnsFromModel from the model
     */
    protected function addColumnsFromModel()
    {
        if (!$this->model || !method_exists($this->model, 'defineListColumns')) {
            return;
        }

        $this->model->defineListColumns($this);
    }
}
