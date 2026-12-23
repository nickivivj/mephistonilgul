import { Node, mergeAttributes } from '@tiptap/react';

export interface ImageAttributes {
  src: string;
  alt?: string;
  title?: string;
}

declare module '@tiptap/react' {
  interface Commands<ReturnType> {
    customImage: {
      setImage: (attrs: ImageAttributes) => ReturnType;
    };
  }
}

export const CustomImage = Node.create({
  name: 'customImage',
  group: 'block',
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: {
        default: null,
      },
      alt: {
        default: null,
      },
      title: {
        default: null,
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'img[src]',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'img',
      mergeAttributes(HTMLAttributes, {
        class: 'editor-content-image',
      }),
    ];
  },

  addCommands() {
    return {
      setImage:
        (attrs: ImageAttributes) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs,
          });
        },
    };
  },
});
