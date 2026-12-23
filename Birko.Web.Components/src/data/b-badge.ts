import { BaseComponent, define } from 'birko-web-core';

export class BBadge extends BaseComponent {
  static get observedAttributes() { return ['variant', 'size']; }

  static get styles() {
    return `
      :host { display: inline-block; }
      .badge {
        display: inline-flex; align-items: center; padding: var(--b-space-2xs, 0.125rem) var(--b-space-sm);
        border-radius: var(--b-radius-full, 9999px); font-size: var(--b-text-xs, 0.6875rem);
        font-weight: var(--b-font-weight-medium, 500); line-height: 1.6; white-space: nowrap;
      }
      .primary { background: var(--b-color-primary-light); color: var(--b-color-primary-text, var(--b-color-primary)); }
      .success { background: var(--b-color-success-light); color: var(--b-color-success-text, var(--b-color-success)); }
      /* TASK-599: danger and warning read their own, stronger pair, so an alert badge looks urgent; the shared
         -light / -text pair other components use is unchanged. Falls back to it where a theme sets neither. */
      /* TASK-1118: and a 1px ring in the full hue, so the edge holds on a washed-out screen; inset, so the badge keeps its
         size beside the other variants. */
      .warning { background: var(--b-badge-warning-bg, var(--b-color-warning-light)); color: var(--b-badge-warning-text, var(--b-color-warning-text, var(--b-color-warning))); box-shadow: inset 0 0 0 1px var(--b-badge-warning-border, var(--b-color-warning)); }
      .danger { background: var(--b-badge-danger-bg, var(--b-color-danger-light)); color: var(--b-badge-danger-text, var(--b-color-danger-text, var(--b-color-danger))); box-shadow: inset 0 0 0 1px var(--b-badge-danger-border, var(--b-color-danger)); }
      .info { background: var(--b-color-info-light); color: var(--b-color-info-text, var(--b-color-info)); }
      .neutral { background: var(--b-bg-tertiary); color: var(--b-text-secondary); }
      :host([size="sm"]) .badge { padding: 0 var(--b-space-xs); font-size: var(--b-text-2xs, 0.625rem); }
      :host([size="lg"]) .badge { padding: var(--b-space-xs) var(--b-space-md); font-size: var(--b-text-sm); }
    `;
  }

  render() {
    return `<span class="badge ${this.attr('variant', 'neutral')}"><slot></slot></span>`;
  }
}

define('b-badge', BBadge);
