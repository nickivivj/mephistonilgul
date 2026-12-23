export interface PaginationOptions {
  width: number;
  height: number;
  fontSizePx: number;
  lineHeight: number;
  fontFamily: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Flatten an inline element's children into atomic HTML tokens
 * (individual words or indivisible inline markers like <sup data-footnote-ref>).
 */
function tokenizeInlineNodes(node: Node): string[] {
  const tokens: string[] = [];

  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? '';
    const parts = text.match(/\S+\s*|\s+/g);
    if (parts) {
      for (const part of parts) {
        tokens.push(escapeHtml(part));
      }
    }
    return tokens;
  }

  if (node.nodeType === Node.ELEMENT_NODE) {
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    // Footnote markers, line breaks, and inline code/images stay indivisible
    if (
      tag === 'sup' ||
      tag === 'sub' ||
      tag === 'br' ||
      tag === 'img' ||
      el.hasAttribute('data-footnote-ref')
    ) {
      tokens.push(el.outerHTML);
      return tokens;
    }

    // Inline formatting tags (em, strong, span, a, s, u, code)
    const attrs = Array.from(el.attributes)
      .map((a) => ` ${a.name}="${a.value.replace(/"/g, '&quot;')}"`)
      .join('');

    const childTokens: string[] = [];
    el.childNodes.forEach((child) => {
      childTokens.push(...tokenizeInlineNodes(child));
    });

    for (const tok of childTokens) {
      tokens.push(`<${tag}${attrs}>${tok}</${tag}>`);
    }
    return tokens;
  }

  return tokens;
}

/**
 * Splits arbitrary book HTML into page-sized HTML chunks that fit cleanly
 * within the given box dimensions and typography settings.
 */
export function paginateHtml(
  html: string,
  options: PaginationOptions
): string[] {
  const trimmed = html.trim();
  if (!trimmed) return ['<p class="opacity-60 italic">Nội dung đang được cập nhật...</p>'];

  const { width, height, fontSizePx, lineHeight, fontFamily } = options;
  if (width <= 80 || height <= 80) {
    return [trimmed];
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(trimmed, 'text/html');
  const rawBlocks: HTMLElement[] = [];

  doc.body.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent?.trim();
      if (txt) {
        const p = doc.createElement('p');
        p.textContent = txt;
        rawBlocks.push(p);
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      rawBlocks.push(node as HTMLElement);
    }
  });

  if (rawBlocks.length === 0) {
    return [trimmed];
  }

  // Create hidden offscreen measurement container matching exact reader typography
  const measure = document.createElement('div');
  measure.className = 'reader-prose';
  measure.style.position = 'fixed';
  measure.style.visibility = 'hidden';
  measure.style.pointerEvents = 'none';
  measure.style.top = '-99999px';
  measure.style.left = '-99999px';
  measure.style.width = `${width}px`;
  measure.style.fontSize = `${fontSizePx}px`;
  measure.style.lineHeight = String(lineHeight);
  measure.style.fontFamily = fontFamily;
  measure.style.boxSizing = 'border-box';
  measure.style.overflowWrap = 'break-word';
  document.body.appendChild(measure);

  const pages: string[] = [];
  const safetyHeight = Math.max(100, height - 4);

  const flushCurrentPage = () => {
    const pageHtml = measure.innerHTML.trim();
    if (pageHtml) {
      pages.push(pageHtml);
    }
    measure.innerHTML = '';
  };

  const fits = () => measure.scrollHeight <= safetyHeight;

  const appendSplitParagraph = (
    tagName: string,
    attrsHtml: string,
    tokens: string[],
    isContinuation = false
  ) => {
    let startIndex = 0;

    while (startIndex < tokens.length) {
      const remaining = tokens.slice(startIndex);
      const clsAttr =
        isContinuation || startIndex > 0
          ? ' data-continued="true"'
          : '';

      // Binary search how many tokens fit on the current page
      let low = 1;
      let high = remaining.length;
      let best = 0;

      const wrapper = document.createElement('div');
      measure.appendChild(wrapper);

      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const sliceHtml = remaining.slice(0, mid).join('');
        wrapper.innerHTML = `<${tagName}${attrsHtml}${clsAttr}>${sliceHtml}</${tagName}>`;
        if (fits()) {
          best = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }

      if (best === 0) {
        // Nothing fits on current page
        measure.removeChild(wrapper);
        if (measure.childNodes.length > 0) {
          flushCurrentPage();
          continue;
        }
        // Even on an empty page, force at least 1 token to prevent infinite loop
        best = 1;
        const forced = document.createElement('div');
        forced.innerHTML = `<${tagName}${attrsHtml}${clsAttr}>${remaining[0]}</${tagName}>`;
        measure.appendChild(forced.firstElementChild ?? forced);
        startIndex += 1;
        flushCurrentPage();
        continue;
      }

      // Avoid leaving a tiny 1-3 word sliver when page already has substantial content
      if (best < remaining.length && best < 6 && measure.childNodes.length > 1) {
        measure.removeChild(wrapper);
        flushCurrentPage();
        continue;
      }

      const finalSlice = remaining.slice(0, best).join('').trimEnd();
      wrapper.innerHTML = `<${tagName}${attrsHtml}${clsAttr}>${finalSlice}</${tagName}>`;
      const createdEl = wrapper.firstElementChild;
      if (createdEl) {
        measure.replaceChild(createdEl, wrapper);
      }

      startIndex += best;
      if (startIndex < tokens.length) {
        flushCurrentPage();
      }
    }
  };

  try {
    for (let i = 0; i < rawBlocks.length; i += 1) {
      const block = rawBlocks[i];
      const tag = block.tagName.toLowerCase();
      const clone = block.cloneNode(true) as HTMLElement;

      // Keep headings together with at least some space below them
      if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
        measure.appendChild(clone);
        const headingTooLow =
          measure.scrollHeight > safetyHeight - fontSizePx * lineHeight * 2.5;
        if ((!fits() || headingTooLow) && measure.childNodes.length > 1) {
          measure.removeChild(clone);
          flushCurrentPage();
          measure.appendChild(clone);
        }
        continue;
      }

      // Try appending whole block first
      measure.appendChild(clone);
      if (fits()) {
        continue;
      }

      // It overflowed: remove and handle cleanly
      measure.removeChild(clone);

      // Split lists item by item
      if (tag === 'ul' || tag === 'ol') {
        const items = Array.from(block.children).filter(
          (c) => c.tagName.toLowerCase() === 'li'
        );
        let currentList = document.createElement(tag);
        let itemIndex = 0;

        while (itemIndex < items.length) {
          const liClone = items[itemIndex].cloneNode(true) as HTMLElement;
          if (!currentList.parentNode) {
            if (tag === 'ol') {
              currentList.setAttribute('start', String(itemIndex + 1));
            }
            measure.appendChild(currentList);
          }
          currentList.appendChild(liClone);

          if (fits()) {
            itemIndex += 1;
          } else {
            currentList.removeChild(liClone);
            if (currentList.children.length === 0) {
              measure.removeChild(currentList);
            }
            if (measure.childNodes.length > 0) {
              flushCurrentPage();
              currentList = document.createElement(tag);
            } else {
              // Single giant <li>: force add it to avoid infinite loop
              if (!currentList.parentNode) measure.appendChild(currentList);
              currentList.appendChild(liClone);
              itemIndex += 1;
              flushCurrentPage();
              currentList = document.createElement(tag);
            }
          }
        }
        continue;
      }

      // Split paragraphs / blockquotes smoothly across pages
      if (tag === 'p' || tag === 'blockquote') {
        const tokens: string[] = [];
        block.childNodes.forEach((child) => {
          tokens.push(...tokenizeInlineNodes(child));
        });

        const attrsHtml = Array.from(block.attributes)
          .map((a) => ` ${a.name}="${a.value.replace(/"/g, '&quot;')}"`)
          .join('');

        if (tokens.length > 0) {
          appendSplitParagraph(tag, attrsHtml, tokens);
          continue;
        }
      }

      // Any other indivisible block (hr, figure, table, pre): place on fresh page
      if (measure.childNodes.length > 0) {
        flushCurrentPage();
      }
      measure.appendChild(clone);
      if (!fits()) {
        flushCurrentPage();
      }
    }

    flushCurrentPage();
  } finally {
    document.body.removeChild(measure);
  }

  return pages.length > 0 ? pages : [trimmed];
}
