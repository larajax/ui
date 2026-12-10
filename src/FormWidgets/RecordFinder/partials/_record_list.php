<?php
    $previewMode = false;
    if ($this->previewMode || $field->readOnly) {
        $previewMode = true;
    }

    $changeScript = "document.getElementById('".$this->getId()."').dispatchEvent(new Event('change', { bubbles: true }))";
?>
<div
    id="<?= $this->getId() ?>"
    class="field-recordfinder is-list loading-indicator-container size-input-text <?= $value ? 'is-populated' : '' ?> <?= $previewMode ? 'is-preview' : '' ?>"
    data-control="recordfinder"
    data-refresh-handler="<?= $this->getEventHandler('onRefresh') ?>"
    data-add-handler="<?= $this->getEventHandler('onAddRecords') ?>">

    <div class="recordfinder-control-container">
        <?php if (!$previewMode): ?>
            <div class="recordfinder-control-toolbar">
                <?php if ($canAddRecords): ?>
                    <button
                        class="backend-toolbar-button control-button toolbar-find-button"
                        data-control="popup"
                        data-size="<?= $popupSize ?? 'huge' ?>"
                        data-handler="<?= $this->getEventHandler('onFindRecord') ?>"
                        data-request-data="recordfinder_flag: 1"
                        type="button">
                        <?= \Larajax\Ui\Facades\Ui::icon('recordfinder.find') ?>
                        <?php if ($value): ?>
                            <?= __("Add") ?>
                        <?php else: ?>
                            <?= __("Select") ?>
                        <?php endif ?>
                    </button>
                <?php endif ?>
                <?php if ($value): ?>
                    <button
                        type="button"
                        class="backend-toolbar-button control-button find-remove-button"
                        data-request="<?= $this->getEventHandler('onClearRecord') ?>"
                        data-request-confirm="<?= e(__("Are you sure?")) ?>"
                        data-request-after-update="<?= e($changeScript) ?>"
                        aria-label="<?= e(__("Clear")) ?>">
                        <?= \Larajax\Ui\Facades\Ui::icon('recordfinder.remove') ?>
                        <?= __("Clear") ?>
                    </button>
                <?php endif ?>
            </div>
        <?php endif ?>

        <div class="recordfinder-record-container">
            <?php foreach ($records as $record): ?>
                <?php
                    $recordName = $this->getRecordName($record);
                    $recordDescription = $this->getRecordDescription($record);
                ?>
                <div class="record-item">
                    <div class="record-data-container">
                        <div class="record-data-container-inner">
                            <div class="icon-container">
                                <?= \Larajax\Ui\Facades\Ui::icon('recordfinder.record') ?>
                            </div>
                            <div class="info">
                                <h4 class="recordname">
                                    <?= e($recordName) ?: 'Undefined' ?>
                                </h4>
                                <?php if ($recordDescription): ?>
                                    <p class="description">
                                        <?= e($recordDescription) ?>
                                    </p>
                                <?php endif ?>
                            </div>
                            <?php if (!$previewMode): ?>
                                <button
                                    type="button"
                                    class="btn-close record-remove-button"
                                    data-request="<?= $this->getEventHandler('onRemoveRecord') ?>"
                                    data-request-data="recordfinder_key: <?= e(json_encode($this->getRecordKey($record))) ?>"
                                    data-request-after-update="<?= e($changeScript) ?>"
                                    aria-label="<?= e(__("Remove")) ?>">
                                </button>
                            <?php endif ?>
                        </div>
                    </div>
                </div>
            <?php endforeach ?>
        </div>
    </div>

    <input
        type="hidden"
        name="<?= $field->getName() ?>"
        id="<?= $field->getId() ?>"
        value=""
    />
    <?php foreach ($value as $recordKey): ?>
        <input
            type="hidden"
            name="<?= $field->getName() ?>[]"
            value="<?= e($recordKey) ?>"
        />
    <?php endforeach ?>
</div>
