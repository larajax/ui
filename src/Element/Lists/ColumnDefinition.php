<?php namespace Larajax\Ui\Element\Lists;

use Larajax\Ui\Element\ElementBase;

/**
 * ColumnDefinition
 *
 * @method $this useConfig(array $config) useConfig applies the supplied configuration
 * @method $this columnName(string $name) columnName for this column
 * @method $this label(string $label) label for list column
 * @method $this shortLabel(string $shortLabel) shortLabel used in list headers
 * @method $this type(string $type) type for display mode, eg: text, number
 * @method $this align(string $align) align the column, eg: left, right or center
 * @method $this hidden(bool $hidden = true) hidden defines the column without ever displaying it
 * @method $this sortable(bool $sortable = true) sortable specifies if this column can be sorted
 * @method $this searchable(bool $searchable = true) searchable specifies if this column can be searched
 * @method $this invisible(bool $invisible = true) invisible is hidden in default list settings
 * @method $this clickable(bool $clickable = true) clickable disables the default click behavior when the column is clicked
 * @method $this order(int $order) order number when displaying
 * @method $this after(string $after) after places this column after another existing column name using the display order (+1)
 * @method $this before(string $before) before places this column before another existing column name using the display order (-1)
 *
 * @package larajax\ui
 * @author Alexey Bobkov, Samuel Georges
 */
class ColumnDefinition extends ElementBase
{
    /**
     * initDefaultValues for this column
     */
    protected function initDefaultValues()
    {
        $this
            ->displayAs('text')
            ->hidden(false)
            ->sortable()
            ->searchable(false)
            ->invisible(false)
            ->clickable()
            ->order(-1)
        ;
    }

    /**
     * displayAs type for this column
     * @todo $config is deprecated, see useConfig
     * @return $this
     */
    public function displayAs(string $type): ColumnDefinition
    {
        $this->type = $type;

        return $this;
    }
}
