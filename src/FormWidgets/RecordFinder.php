<?php namespace Larajax\Ui\FormWidgets;

use Illuminate\Support\Facades\Lang;
use October\Rain\Exception\ApplicationException;
use Larajax\Ui\Classes\FormWidgetBase;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Larajax\Ui\Helpers\Input;

/**
 * RecordFinder renders a record finder field
 *
 *    user:
 *        label: User
 *        type: recordfinder
 *        list: ~/plugins/rainlab/user/models/user/columns.yaml
 *        recordsPerPage: 10
 *        title: Find Record
 *        keyFrom: id
 *        nameFrom: name
 *        descriptionFrom: email
 *        conditions: email = "bob@example.com"
 *        modelScope: whereActive
 *        searchMode: all
 *        searchScope: searchUsers
 *        useRelation: false
 *        modelClass: RainLab\User\Models\User
 *        maxItems: 5
 *
 * @package larajax\ui
 * @author Alexey Bobkov, Samuel Georges
 */
class RecordFinder extends FormWidgetBase
{
    use \Larajax\Ui\Traits\FormModelWidget;

    //
    // Configurable Properties
    //

    /**
     * @var string keyFrom is the field name to use for key
     */
    public $keyFrom;

    /**
     * @var string nameFrom is the relation column to display for the name
     */
    public $nameFrom = 'name';

    /**
     * @var string descriptionFrom is the relation column to display for the description
     */
    public $descriptionFrom;

    /**
     * @var string title text to display for the title of the popup list form
     */
    public $title = 'Find Record';

    /**
     * @var int recordsPerPage is the maximum rows to display for each page
     */
    public $recordsPerPage = 10;

    /**
     * @var string modelScope uses a custom scope method for the list query.
     */
    public $modelScope;

    /**
     * @var string conditions filters the relation using a raw where query statement.
     */
    public $conditions;

    /**
     * @var mixed defaultSort column to look for.
     */
    public $defaultSort;

    /**
     * @var bool showSetup in the search list.
     */
    public $showSetup = false;

    /**
     * @var bool|array|null structure configuration in the search list.
     */
    public $structure = null;

    /**
     * @var string searchMode if searching the records, specifies a policy to use.
     * - all: result must contain all words
     * - any: result can contain any word
     * - exact: result must contain the exact phrase
     */
    public $searchMode;

    /**
     * @var bool inlineOptions displays the field with buttons alongside the selected record
     * with an assumed amount of horizontal space to accommodate it. Disable this mode
     * if horizontal space is limited.
     */
    public $inlineOptions = true;

    /**
     * @var string searchScope uses a custom scope method for performing searches.
     */
    public $searchScope;

    /**
     * @var boolean useRelation flag for using the name of the field as a relation
     * name to interact with directly on the parent model. Default: true. Disable
     * to return just the selected model's ID
     */
    public $useRelation = true;

    /**
     * @var string modelClass of the model to use for listing records when
     * useRelation = false
     */
    public $modelClass;

    /**
     * @var string popupSize as, either giant, huge, large, small, tiny or adaptive
     */
    public $popupSize = 'huge';

    /**
     * @var int|null maxItems allowed, where 0 is unlimited and null detects it from the relation or column type.
     */
    public $maxItems;

    //
    // Object Properties
    //

    /**
     * @inheritDoc
     */
    protected $defaultAlias = 'recordfinder';

    /**
     * @var Model|Collection|null relationModel is the selected record, or a collection of records when multiple.
     */
    public $relationModel;

    /**
     * @var string|int relationKeyValue
     */
    protected $relationKeyValue = -1;

    /**
     * @var \Larajax\Ui\Widgets\Lists listWidget reference to the widget used for viewing (list or form).
     */
    protected $listWidget;

    /**
     * @var \Larajax\Ui\Widgets\Search searchWidget reference to the widget used for searching
     */
    protected $searchWidget;

    /**
     * @var \Larajax\Ui\Widgets\Filter filterWidget reference to the widget used for filtering
     */
    protected $filterWidget;

    /**
     * @inheritDoc
     */
    public function init()
    {
        $this->fillFromConfig([
            'title',
            'keyFrom',
            'nameFrom',
            'descriptionFrom',
            'modelScope',
            'defaultSort',
            'showSetup',
            'structure',
            'conditions',
            'inlineOptions',
            'searchMode',
            'searchScope',
            'recordsPerPage',
            'useRelation',
            'modelClass',
            'popupSize',
            'maxItems',
        ]);

        if (isset($this->config->scope)) {
            $this->modelScope = $this->config->scope;
        }

        if (!$this->useRelation && !class_exists($this->modelClass)) {
            throw new ApplicationException(Lang::get('The provided model class ":modelClass" for the recordfinder is invalid', ['modelClass' => $this->modelClass]));
        }

        $this->processMaxItems();

        if (!Input::post('recordfinder_flag')) {
            return;
        }

        $this->listWidget = $this->makeListWidget();
        $this->listWidget->bindToController();

        // Search widget
        if ($this->searchWidget = $this->makeSearchWidget()) {
            $this->listWidget->setSearchTerm($this->searchWidget->getActiveTerm());

            // Link the Search Widget to the List Widget
            $this->searchWidget->bindEvent('search.submit', function () {
                $this->listWidget->setSearchTerm($this->searchWidget->getActiveTerm());
                return $this->listWidget->onRefresh();
            });

            $this->searchWidget->bindToController();
        }

        // Filter widget
        if ($this->filterWidget = $this->makeFilterWidget()) {
            // Filter the list when the scopes are changed
            $this->filterWidget->bindToListWidget($this->listWidget);

            $this->filterWidget->bindToController();
        }
    }

    /**
     * @inheritDoc
     */
    public function render()
    {
        $this->prepareVars();
        return $this->makePartial('container');
    }

    /**
     * prepareVars for display
     */
    public function prepareVars()
    {
        $this->relationModel = $this->getLoadValue();

        if ($this->formField->disabled) {
            $this->previewMode = true;
        }

        $this->vars['displayMode'] = $this->getDisplayMode();
        $this->vars['popupSize'] = $this->popupSize;
        $this->vars['field'] = $this->formField;
        $this->vars['listWidget'] = $this->listWidget;
        $this->vars['searchWidget'] = $this->searchWidget;
        $this->vars['filterWidget'] = $this->filterWidget;
        $this->vars['title'] = $this->title;
        $this->vars['isMultiple'] = $this->isMultiple();

        if ($this->isMultiple()) {
            $this->vars['records'] = $this->relationModel;
            $this->vars['value'] = $this->getRecordKeys($this->relationModel);
            $this->vars['canAddRecords'] = !$this->maxItems || $this->relationModel->count() < $this->maxItems;
        }
        else {
            $this->vars['value'] = $this->getKeyValue();
            $this->vars['nameValue'] = $this->getNameValue();
            $this->vars['descriptionValue'] = $this->getDescriptionValue();
        }
    }

    /**
     * onRefresh AJAX handler
     */
    public function onRefresh()
    {
        $value = Input::post($this->getFieldName());

        $this->setKeyValue($value);

        $this->prepareVars();

        return ['#'.$this->getId('container') => $this->makePartial('recordfinder')];
    }

    /**
     * onAddRecords AJAX handler adds the records checked in the popup list to the selection.
     */
    public function onAddRecords()
    {
        $checkedKeys = $this->getKeyValuesFromPrimaryKeys(
            $this->normalizeKeyValues(Input::post('recordfinder_checked'))
        );

        $keys = $this->normalizeKeyValues(array_merge(
            (array) Input::post($this->getFieldName()),
            $checkedKeys
        ));

        if ($this->maxItems && count($keys) > $this->maxItems) {
            throw new ApplicationException(__('You can select up to :max records.', ['max' => $this->maxItems]));
        }

        $this->setKeyValue($keys);

        $this->prepareVars();

        return ['#'.$this->getId('container') => $this->makePartial('recordfinder')];
    }

    /**
     * onRemoveRecord AJAX handler removes a single record from the selection.
     */
    public function onRemoveRecord()
    {
        $removeKey = (string) Input::post('recordfinder_key');

        $keys = array_filter($this->normalizeKeyValues(Input::post($this->getFieldName())), function ($key) use ($removeKey) {
            return (string) $key !== $removeKey;
        });

        $this->setKeyValue($keys);

        $this->prepareVars();

        return ['#'.$this->getId('container') => $this->makePartial('recordfinder')];
    }

    /**
     * onClearRecord AJAX handler
     */
    public function onClearRecord()
    {
        $this->setKeyValue(null);

        $this->prepareVars();

        return ['#'.$this->getId('container') => $this->makePartial('recordfinder')];
    }

    /**
     * onFindRecord AJAX handler
     */
    public function onFindRecord()
    {
        $this->prepareVars();

        // Purge the search term stored in session
        if ($this->searchWidget) {
            $this->listWidget->setSearchTerm(null);
            $this->searchWidget->setActiveTerm(null);
        }

        return $this->makePartial('recordfinder_form');
    }

    /**
     * @inheritDoc
     */
    public function getSaveValue($value)
    {
        if ($this->isMultiple()) {
            return $this->normalizeKeyValues($value) ?: null;
        }

        return strlen($value) ? $value : null;
    }

    /**
     * @inheritDoc
     */
    public function getLoadValue()
    {
        if ($this->isMultiple()) {
            return $this->getLoadRecords();
        }

        $value = null;

        if ($this->useRelation) {
            [$model, $attribute] = $this->resolveModelAttribute($this->valueFrom);
            if ($model !== null) {
                $value = $model->{$attribute};
            }

            // Multi support
            if ($value instanceof Collection) {
                $value = $value->first();
            }
        }
        else {
            $value = parent::getLoadValue();
            if ($value) {
                $value = $this->modelClass::where($this->getKeyFromAttributeName(), $value)->first();
            }
        }

        return $value;
    }

    /**
     * getLoadRecords returns the selected records in the order they were selected.
     */
    protected function getLoadRecords(): Collection
    {
        if (!$this->useRelation) {
            $keys = $this->normalizeKeyValues(parent::getLoadValue());
            if (!$keys) {
                return new Collection;
            }

            $records = $this->modelClass::whereIn($this->getKeyFromAttributeName(), $keys)->get();

            return $this->sortRecordsByKeys($records, $keys);
        }

        [$model, $attribute] = $this->resolveModelAttribute($this->valueFrom);

        $records = $model !== null ? $model->{$attribute} : null;
        if (!$records instanceof Collection) {
            return new Collection;
        }

        // Keys set from user input determine the order, otherwise the relation does
        if ($this->relationKeyValue !== -1) {
            return $this->sortRecordsByKeys($records, (array) $this->relationKeyValue);
        }

        return $records;
    }

    /**
     * sortRecordsByKeys orders records to match the supplied keys.
     */
    protected function sortRecordsByKeys(Collection $records, array $keys): Collection
    {
        $positions = array_flip(array_map('strval', $keys));

        return $records->sortBy(function ($record) use ($positions) {
            return $positions[(string) $this->getRecordKey($record)] ?? PHP_INT_MAX;
        })->values();
    }

    /**
     * getKeyValuesFromPrimaryKeys converts the primary keys posted by list checkboxes to key values.
     */
    protected function getKeyValuesFromPrimaryKeys(array $primaryKeys): array
    {
        $model = $this->useRelation ? $this->getRelationModel() : new $this->modelClass;
        $keyName = $this->getKeyFromAttributeName();

        if (!$primaryKeys || $keyName === $model->getKeyName()) {
            return $primaryKeys;
        }

        $keyValues = $model->newQuery()
            ->whereIn($model->getKeyName(), $primaryKeys)
            ->pluck($keyName, $model->getKeyName())
            ->all();

        $result = [];
        foreach ($primaryKeys as $primaryKey) {
            if (isset($keyValues[$primaryKey])) {
                $result[] = $keyValues[$primaryKey];
            }
        }

        return $result;
    }

    /**
     * normalizeKeyValues returns a list of unique keys with empty values removed.
     */
    protected function normalizeKeyValues($value): array
    {
        $keys = array_filter((array) $value, function ($key) {
            return is_scalar($key) && strlen((string) $key);
        });

        return array_values(array_unique($keys));
    }

    /**
     * setKeyValue
     */
    public function setKeyValue($value)
    {
        if ($this->isMultiple()) {
            $value = $this->normalizeKeyValues($value);
        }

        $this->relationKeyValue = $value;

        if ($this->useRelation) {
            [$model, $attribute] = $this->resolveModelAttribute($this->valueFrom);
            app('model.inspector')->setRelationValue($model, $attribute, $value);
        }
        else {
            $this->formField->value = $value;
        }
    }

    /**
     * getKeyValue
     */
    public function getKeyValue()
    {
        if ($this->relationKeyValue !== -1) {
            return $this->relationKeyValue;
        }

        if ($this->isMultiple()) {
            return $this->relationModel ? $this->getRecordKeys($this->relationModel) : [];
        }

        if (!$this->relationModel) {
            return null;
        }

        return $this->useRelation
            ? $this->relationModel->{$this->getKeyFromAttributeName()}
            : $this->formField->value;
    }

    /**
     * getKeyFromAttributeName
     */
    protected function getKeyFromAttributeName()
    {
        if ($this->keyFrom) {
            return $this->keyFrom;
        }

        if (!$this->useRelation) {
            return 'id';
        }

        $relationType = $this->getRelationType();
        $relationObject = $this->getRelationObject();

        // Relations can specify a custom local or foreign "other" key,
        // which can be detected and implemented here automatically.
        if (in_array($relationType, ['belongsTo'])) {
            $primaryKeyName = $relationObject->getOwnerKeyName();
        }
        elseif (
            in_array($relationType, ['hasMany', 'hasOne', 'belongsToMany', 'morphedByMany', 'morphToMany']) &&
            method_exists($relationObject, 'getRelatedKeyName')
        ) {
            $primaryKeyName = $relationObject->getRelatedKeyName();
        }
        else {
            $primaryKeyName = $this->getRelationModel()->getKeyName();
        }

        return $primaryKeyName;
    }

    /**
     * getNameValue
     */
    public function getNameValue()
    {
        if (!$this->relationModel || !$this->nameFrom) {
            return null;
        }

        return $this->relationModel->{$this->nameFrom};
    }

    /**
     * getDescriptionValue
     */
    public function getDescriptionValue()
    {
        if (!$this->relationModel || !$this->descriptionFrom) {
            return null;
        }

        return $this->relationModel->{$this->descriptionFrom};
    }

    /**
     * getRecordKey returns the key value of a selected record.
     */
    public function getRecordKey(Model $record): mixed
    {
        return $record->{$this->getKeyFromAttributeName()};
    }

    /**
     * getRecordKeys returns the key values of the selected records.
     */
    public function getRecordKeys(Collection $records): array
    {
        return $records->map(function ($record) {
            return $this->getRecordKey($record);
        })->all();
    }

    /**
     * getRecordName returns the display name of a selected record.
     */
    public function getRecordName(Model $record): mixed
    {
        return $this->nameFrom ? $record->{$this->nameFrom} : null;
    }

    /**
     * getRecordDescription returns the display description of a selected record.
     */
    public function getRecordDescription(Model $record): mixed
    {
        return $this->descriptionFrom ? $record->{$this->descriptionFrom} : null;
    }

    /**
     * isMultiple returns true when more than one record can be selected.
     */
    public function isMultiple(): bool
    {
        return $this->maxItems !== 1;
    }

    /**
     * getDisplayMode returns the partial name used to display the selection.
     */
    protected function getDisplayMode(): string
    {
        if ($this->isMultiple()) {
            return 'list';
        }

        return $this->inlineOptions ? 'single' : 'multi';
    }

    /**
     * processMaxItems resolves the selection limit, where a singular relation always holds one record.
     */
    protected function processMaxItems(): void
    {
        [$model, $attribute] = $this->model
            ? $this->nearestModelAttribute($this->valueFrom)
            : [null, null];

        $inspector = app('model.inspector');

        if ($this->useRelation && $inspector->hasRelation($model, $attribute)) {
            if ($inspector->isRelationTypeSingular($model, $attribute)) {
                $this->maxItems = 1;
            }
            elseif ($this->maxItems === null) {
                $this->maxItems = 0;
            }
        }
        elseif ($this->maxItems === null) {
            $this->maxItems = !$this->useRelation && $inspector->isJsonable($model, $attribute) ? 0 : 1;
        }

        $this->maxItems = (int) $this->maxItems;
    }

    /**
     * makeListWidget
     */
    protected function makeListWidget()
    {
        $config = $this->makeConfig($this->getConfig('list'));
        $config->model = $this->useRelation ? $this->getRelationModel() : new $this->modelClass;
        $config->alias = $this->alias . 'List';
        $config->showSetup = $this->showSetup;
        $config->showCheckboxes = $this->isMultiple();
        $config->defaultSort = $this->defaultSort;
        $config->recordsPerPage = $this->recordsPerPage;
        $config->recordOnClick = $this->isMultiple()
            ? "jax.fetchControl(this.closest('.control-list'), 'listwidget').toggleChecked(this)"
            : sprintf("jax.fetchControl(document.getElementById('%s'), 'recordfinder').updateRecord(this, ':" . $this->getKeyFromAttributeName() . "')", $this->getId());

        // Structure support
        $structureConfig = $this->makeListStructureConfig($config);
        if ($structureConfig) {
            $widget = $this->makeWidget(\Larajax\Ui\Widgets\ListStructure::class, $structureConfig);
        }
        else {
            $widget = $this->makeWidget(\Larajax\Ui\Widgets\Lists::class, $config);
        }

        $widget->setSearchOptions([
            'mode' => $this->searchMode,
            'scope' => $this->searchScope,
        ]);

        if ($sqlConditions = $this->conditions) {
            $widget->bindEvent('list.extendQueryBefore', function ($query) use ($sqlConditions) {
                $query->whereRaw($sqlConditions);
            });
        }
        elseif ($scopeMethod = $this->modelScope) {
            $widget->bindEvent('list.extendQueryBefore', function ($query) use ($scopeMethod) {
                if ($callableMethod = $this->formField->getCallableMethodFromValue($scopeMethod)) {
                    $callableMethod($query, $this->model);
                }
                elseif (is_string($scopeMethod)) {
                    $query->$scopeMethod($this->model);
                }
            });
        }
        else {
            if ($this->useRelation) {
                $widget->bindEvent('list.extendQueryBefore', function ($query) {
                    // Plain Eloquent relations have no defined constraints to apply
                    $relationObject = $this->getRelationObject();
                    if (method_exists($relationObject, 'addDefinedConstraintsToQuery')) {
                        $relationObject->addDefinedConstraintsToQuery($query);
                    }
                });
            }
        }

        return $widget;
    }

    /**
     * makeListStructureConfig
     */
    protected function makeListStructureConfig($config)
    {
        if ($this->structure === false) {
            return null;
        }

        $structureConfig = [];
        if (is_array($this->structure)) {
            $structureConfig = $this->structure;
        }
        elseif ($this->structure === true) {
            $structureConfig['showTree'] = true;
        }
        elseif (
            ($model = $config->model) &&
            app('model.inspector')->isInstanceOf($model, \October\Contracts\Database\TreeInterface::class)
        ) {
            $structureConfig['showTree'] = true;
        }

        // Force read-only mode
        if ($structureConfig) {
            $structureConfig = ['showReorder' => false] + $structureConfig;
            return $this->mergeConfig($config, $structureConfig);
        }

        return null;
    }

    /**
     * makeSearchWidget
     */
    protected function makeSearchWidget()
    {
        $config = $this->makeConfig();
        $config->alias = $this->alias . 'Search';
        $config->growable = false;
        $config->prompt = __('Search...');
        $widget = $this->makeWidget(\Larajax\Ui\Widgets\Search::class, $config);
        $widget->cssClasses[] = 'recordfinder-search';
        return $widget;
    }

    /**
     * makeFilterWidget
     */
    protected function makeFilterWidget()
    {
        $filterConfig = $this->getConfig('filter');
        if (!$filterConfig) {
            return null;
        }

        $config = $this->makeConfig($filterConfig);
        $config->model = $this->useRelation ? $this->getRelationModel() : new $this->modelClass;
        $config->alias = $this->alias . 'Filter';
        $widget = $this->makeWidget(\Larajax\Ui\Widgets\Filter::class, $config);
        $widget->cssClasses[] = 'recordfinder-filter';
        return $widget;
    }

    /**
     * resetFormValue from the form field
     */
    public function resetFormValue()
    {
        $this->setKeyValue($this->formField->value);

        // Transfer approved config
        $this->modelScope = $this->formField->modelScope ?: $this->formField->scope;
        $this->conditions = $this->formField->conditions;
        $this->defaultSort = $this->formField->defaultSort;
    }
}
