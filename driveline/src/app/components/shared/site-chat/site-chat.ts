import { DOCUMENT } from '@angular/common';
import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { SiteChatService } from '../../../services/site-chat.service';
import { ChatPanelComponent } from './chat-panel';

/**
 * The button that opens the AI chat. It asks SNA Hub once, after the page is up, whether this address has the
 * chat; until the answer is yes nothing is drawn. The window itself is loaded on the first click.
 */
@Component({
  selector: 'app-site-chat',
  imports: [ChatPanelComponent],
  template: `
    @if (chat.on()) {
      @if (open()) {
        @defer (on immediate) {
          <app-chat-panel [carId]="carId()" (closed)="close(button)" />
        } @placeholder {
          <span class="sr-only" role="status">Opening the chat</span>
        }
      }
      <button
        #button
        type="button"
        class="site-chat-button print:hidden"
        [class.on-vehicle]="!!carId()"
        [class.is-open]="open()"
        [attr.aria-expanded]="open()"
        aria-haspopup="dialog"
        (click)="open.set(true)"
        data-chat-open
      >
        <svg class="h-6 w-6 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M8 10h8m-8 4h5m-9 6.5V6a2 2 0 012-2h12a2 2 0 012 2v9a2 2 0 01-2 2H8.5L4 20.5z" /></svg>
        <span>Ask our AI</span>
      </button>
    }
  `,
})
export class SiteChatComponent {
  protected readonly chat = inject(SiteChatService);
  private readonly router = inject(Router);
  readonly open = signal(false);
  private readonly url = toSignal(this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)), { initialValue: this.router.url });
  /** The car whose page is open, so "this car" can be understood. */
  readonly carId = computed(() => /^\/vehicle\/([A-Za-z0-9_-]{1,40})/.exec(this.url())?.[1] ?? '');

  /** The button was hidden while the window was open, so the keyboard's place is put back by hand. */
  close(button: HTMLElement): void {
    this.open.set(false);
    setTimeout(() => button.focus({ preventScroll: true }), 30);
  }

  constructor() {
    const doc = inject(DOCUMENT);
    afterNextRender(() => {
      const start = () => setTimeout(() => void this.chat.look(), 1200);
      if (doc.readyState === 'complete') start();
      else doc.defaultView?.addEventListener('load', start, { once: true });
    });
  }
}
