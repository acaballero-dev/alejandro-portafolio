import { Editor, Extension, Mark, isValidCSSStyleValue } from '@tiptap/core';
import { Highlight } from '@tiptap/extension-highlight';
import { Image } from '@tiptap/extension-image';
import { Subscript } from '@tiptap/extension-subscript';
import { Superscript } from '@tiptap/extension-superscript';
import { TableKit } from '@tiptap/extension-table';
import { TextAlign } from '@tiptap/extension-text-align';
import { TextStyleKit } from '@tiptap/extension-text-style';
import { StarterKit } from '@tiptap/starter-kit';
import { borderSides, tableFillInk } from './table-editing.js';

const textBlocks = ['paragraph', 'heading'];
const textStyleTypes = ['textStyle', ...textBlocks];
const margins = ['marginTop', 'marginRight', 'marginBottom', 'marginLeft', 'marginInlineStart', 'marginInlineEnd'];

function styleAttribute(name, property = name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)) {
  return {
    default: null,
    parseHTML: element => element.style.getPropertyValue(property) || null,
    renderHTML: attributes => {
      const value = attributes[name];
      if (!isValidCSSStyleValue(value) || /\b(?:url|expression)\s*\(/i.test(value) || !CSS.supports(property, value)) {
        return {};
      }
      return { style: `${property}: ${value}` };
    },
  };
}

function styleAttributes(...names) {
  return Object.fromEntries(names.map(name => [name, styleAttribute(name)]));
}

const DocumentFormatting = Extension.create({
  name: 'documentFormatting',
  addGlobalAttributes() {
    return [
      {
        types: textBlocks,
        attributes: {
          id: { default: null, keepOnSplit: false, parseHTML: element => element.getAttribute('id') },
          ...styleAttributes('backgroundColor', 'textIndent', 'whiteSpace', ...margins),
        },
      },
      {
        types: ['bulletList', 'orderedList'],
        attributes: styleAttributes('listStyleType', 'paddingLeft', 'paddingRight', 'paddingInlineStart', ...margins),
      },
      {
        types: ['listItem'],
        attributes: {
          value: { default: null, keepOnSplit: false, parseHTML: element => element.hasAttribute('value') ? element.value : null },
          ...styleAttributes('listStyleType'),
        },
      },
      {
        types: ['tableCell', 'tableHeader'],
        attributes: {
          ...styleAttributes('backgroundColor', 'verticalAlign', 'height', 'padding', ...borderSides),
          customFill: {
            default: false,
            parseHTML: element => element.hasAttribute('data-table-fill'),
            renderHTML: ({ customFill, color }) => customFill ? { 'data-table-fill': color ? 'custom' : 'auto' } : {},
          },
          color: {
            ...styleAttribute('color'),
            parseHTML: element => element.dataset.tableFill === 'auto' ? null : element.style.color || null,
            renderHTML: ({ color, customFill, backgroundColor }) => styleAttribute('color').renderHTML({
              color: color || (customFill ? tableFillInk(backgroundColor) : null),
            }),
          },
        },
      },
    ];
  },
});

const InlineHighlight = Highlight.extend({
  parseHTML() {
    return [
      ...this.parent(),
      {
        tag: 'span[style]',
        consuming: false,
        getAttrs: element => element.style.backgroundColor && element.style.backgroundColor !== 'transparent' ? {} : false,
      },
    ];
  },
}).configure({ multicolor: true });

const Spoiler = Mark.create({
  name: 'spoiler',
  inclusive: false,
  parseHTML() {
    return [{ tag: 'span[data-spoiler]' }];
  },
  renderHTML() {
    return ['span', { 'data-spoiler': '' }, 0];
  },
  addCommands() {
    return { toggleSpoiler: () => ({ commands }) => commands.toggleMark(this.name) };
  },
});

function imageSource(value) {
  const src = typeof value === 'string' ? value.trim() : '';
  if (!src) return null;
  if (/^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i.test(src)) return src;
  try {
    const { protocol } = new URL(src, 'https://example.invalid/');
    return ['http:', 'https:', 'blob:'].includes(protocol) ? src : null;
  } catch {
    return null;
  }
}

const InlineImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent(),
      src: {
        default: null,
        parseHTML: element => imageSource(element.getAttribute('src')),
        renderHTML: attributes => ({ src: imageSource(attributes.src) }),
      },
      odtAsset: {
        default: null,
        parseHTML: element => element.getAttribute('data-odt-asset'),
        renderHTML: ({ odtAsset }) => ({ 'data-odt-asset': odtAsset }),
      },
      widthStyle: styleAttribute('widthStyle', 'width'),
      heightStyle: styleAttribute('heightStyle', 'height'),
      ...styleAttributes('verticalAlign', 'maxWidth', 'minWidth', 'aspectRatio', ...margins),
    };
  },
  parseHTML() {
    return [{
      tag: 'img[src], img[data-odt-asset]',
      getAttrs: element => element.hasAttribute('data-odt-asset') || imageSource(element.getAttribute('src')) ? {} : false,
    }];
  },
}).configure({ inline: true, HTMLAttributes: { class: 'beta-inline-image' } });

export function createRichTextEditor({ element, content = '', onUpdate, onSelectionUpdate, onFocus, onBlur, onKeyDown }) {
  const editor = new Editor({
    element,
    content,
    extensions: [
      StarterKit.configure({
        bulletList: { keepMarks: true },
        orderedList: { keepMarks: true },
        link: { openOnClick: false, HTMLAttributes: { target: null } },
        trailingNode: { notAfter: ['heading'] },
      }),
      TextStyleKit.configure({
        backgroundColor: false,
        color: { types: textStyleTypes },
        fontFamily: { types: textStyleTypes },
        fontSize: { types: textStyleTypes },
        lineHeight: { types: textStyleTypes },
      }),
      TextAlign.configure({ types: textBlocks, alignments: ['left', 'center', 'right', 'justify', 'start', 'end'] }),
      InlineHighlight,
      Spoiler,
      Subscript,
      Superscript,
      TableKit.configure({ table: { resizable: true, cellMinWidth: 50 } }),
      InlineImage,
      DocumentFormatting,
    ],
    editorProps: {
      attributes: { 'aria-multiline': 'true' },
      handleKeyDown: (_view, event) => onKeyDown?.(event, editor) ?? false,
    },
    onUpdate: ({ editor }) => onUpdate?.(editor),
    onSelectionUpdate: ({ editor }) => onSelectionUpdate?.(editor),
    onFocus: ({ editor }) => onFocus?.(editor),
    onBlur: ({ editor }) => onBlur?.(editor),
  });
  return editor;
}
