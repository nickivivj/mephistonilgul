import { Node, mergeAttributes } from '@tiptap/react';

export interface FootnoteMarkerAttributes {
  footnoteId: string;
  number: number;
}

declare module '@tiptap/react' {
  interface Commands<ReturnType> {
    footnoteMarker: {
      insertFootnoteMarker: (attrs: FootnoteMarkerAttributes) => ReturnType;
    };
  }
}

export const FootnoteMarker = Node.create({
  name: 'footnoteMarker',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      footnoteId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-footnote-id'),
        renderHTML: (attributes) => {
          if (!attributes.footnoteId) return {};
          return { 'data-footnote-id': attributes.footnoteId };
        },
      },
      number: {
        default: 1,
        parseHTML: (element) => {
          const raw = element.getAttribute('data-footnote-number');
          const parsed = raw ? Number.parseInt(raw, 10) : 1;
          return Number.isNaN(parsed) ? 1 : parsed;
        },
        renderHTML: (attributes) => ({
          'data-footnote-number': String(attributes.number ?? 1),
        }),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'sup[data-footnote-ref]',
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const num = node.attrs.number ?? 1;
    return [
      'sup',
      mergeAttributes(HTMLAttributes, {
        'data-footnote-ref': 'true',
        class: 'footnote-ref',
      }),
      `[${num}]`,
    ];
  },

  addCommands() {
    return {
      insertFootnoteMarker:
        (attrs: FootnoteMarkerAttributes) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs,
          });
        },
    };
  },
});
