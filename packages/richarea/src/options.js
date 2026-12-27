import { makeHooks } from './hooks.js';
import { makeIcons } from './icons.js';

/**
 * Default paragraph formats, as format keys to lang keys.
 */
export const defaultParagraphFormats = {
    N: 'formatNormal',
    H1: 'formatHeading1',
    H2: 'formatHeading2',
    H3: 'formatHeading3',
    H4: 'formatHeading4',
    PRE: 'formatCode'
};

/**
 * Default editor options.
 */
export const defaultOptions = {
    content: '',
    placeholder: '',
    readOnly: false,
    useLineBreaks: false,
    lang: {},
    icons: {},

    // Translation from languages/, defaulting to the page's lang
    language: null,

    // Page draws the toolbar from getToolbarItems() and getButtonState()
    externalToolbar: false,

    toolbarButtons: [
        'paragraphFormat',
        'align',
        'bold',
        'italic',
        'underline',
        '|',
        'formatOL',
        'formatUL',
        '|',
        'insertSnippet',
        'insertTable',
        'insertPageLink',
        'insertImage',
        'insertHR',
        'html'
    ],

    buttons: {},

    // Format keys to labels, defaulting to defaultParagraphFormats
    paragraphFormat: null,

    paragraphStyles: {
        'rich-text-gray': 'Gray',
        'rich-text-bordered': 'Bordered',
        'rich-text-spaced': 'Spaced',
        'rich-text-uppercase': 'Uppercase'
    },

    inlineStyles: {
        'rich-class-code': 'Code',
        'rich-class-highlighted': 'Highlighted',
        'rich-class-transparency': 'Transparent'
    },

    imageStyles: {
        'rich-img-rounded': 'Rounded',
        'rich-img-bordered': 'Bordered'
    },

    linkStyles: {
        'rich-link-green': 'Green',
        'rich-link-strong': 'Thick'
    },

    tableStyles: {
        'rich-dashed-borders': 'Dashed Borders',
        'rich-alternate-rows': 'Alternate Rows'
    },

    tableCellStyles: {
        'rich-cell-highlighted': 'Highlighted',
        'rich-cell-thick-border': 'Thick'
    },

    imageAlignClasses: {
        left: 'rich-img-inline rich-img-left',
        center: 'rich-img-block',
        right: 'rich-img-inline rich-img-right'
    },

    imageDefaultAlign: 'center',

    imageResize: true,

    fontFamily: {
        'Arial,Helvetica,sans-serif': 'Arial',
        'Georgia,serif': 'Georgia',
        'Impact,Charcoal,sans-serif': 'Impact',
        'Tahoma,Geneva,sans-serif': 'Tahoma',
        "'Times New Roman',Times,serif": 'Times New Roman',
        'Verdana,Geneva,sans-serif': 'Verdana'
    },

    fontSize: ['8', '9', '10', '11', '12', '14', '18', '24', '30', '36', '48', '60', '72', '96'],

    colors: [
        '#61BD6D', '#1ABC9C', '#54ACD2', '#2C82C9', '#9365B8', '#475577', '#CCCCCC',
        '#41A85F', '#00A885', '#3D8EB9', '#2969B0', '#553982', '#28324E', '#000000',
        '#F7DA64', '#FBA026', '#EB6B56', '#E25041', '#A38F84', '#EFEFEF', '#FFFFFF',
        '#FAC51C', '#F37934', '#D14841', '#B8312F', '#7C706B', '#D1D5D8'
    ],

    emoticons: [
        '😀', '😁', '😂', '😃', '😄', '😅', '😆', '😇', '😈', '😉',
        '😊', '😋', '😌', '😍', '😎', '😏', '😐', '😑', '😒', '😓',
        '😔', '😕', '😖', '😗', '😘', '😙', '😚', '😛', '😜', '😝',
        '😞', '😟', '😠', '😡', '😢', '😣', '😤', '😥', '😦', '😧',
        '😨', '😩', '😪', '😫', '😬', '😭', '😮', '😯', '😰', '😱',
        '😲', '😳', '😴', '😵', '😶', '😷', '👍', '👎', '👏', '🙏'
    ],

    linkProtocols: [],
    hooks: {},
    sourceEditor: null,
    extensions: [],

    // Unknown HTML kept via allowTags, see extensions/passthrough.js
    allowTags: null,
    allowAttrs: null,
    allowEmptyTags: null,
    noWrapTags: null,
    // Tags removed with what they hold before the content is read
    removeTags: null
};

/**
 * makeOptions merges options over copied defaults and resolves hooks.
 */
export function makeOptions(options) {
    const result = {};

    Object.keys(defaultOptions).forEach((key) => {
        const value = defaultOptions[key];

        if (Array.isArray(value)) {
            result[key] = value.slice();
        }
        else if (value && typeof value === 'object') {
            result[key] = { ...value };
        }
        else {
            result[key] = value;
        }
    });

    Object.keys(options || {}).forEach((key) => {
        if (options[key] !== undefined && options[key] !== null) {
            result[key] = options[key];
        }
    });

    result.hooks = makeHooks(result.hooks);
    result.icons = makeIcons(result.icons);

    return result;
}

/**
 * makeParagraphFormats returns the default formats, translated.
 */
export function makeParagraphFormats(trans) {
    const result = {};

    Object.keys(defaultParagraphFormats).forEach((key) => {
        result[key] = trans(defaultParagraphFormats[key]);
    });

    return result;
}
