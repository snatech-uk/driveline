import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import { DealerContextService } from './dealer-context.service';

/** One line of the chat. `cars` are car numbers the answer is about; `contact` offers the form. */
export interface ChatLine { role: 'user' | 'assistant'; text: string; cars?: string[]; contact?: boolean; failed?: boolean }
export interface ChatDetails { name: string; email: string; phone: string; message: string }

/**
 * The AI chat for visitors (SNA Hub's server part, functions/site-chat.js). It appears only where SNA Tech has
 * switched it on for this web address. What is typed lives in this open page and is gone when it closes;
 * nothing is stored in the browser.
 */
@Injectable({ providedIn: 'root' })
export class SiteChatService {
  private readonly document = inject(DOCUMENT);
  private readonly dealer = inject(DealerContextService);

  readonly on = signal(false);
  /** A demo address: enquiries go to SNA Tech's test dealer. */
  readonly demo = signal(false);
  readonly lines = signal<ChatLine[]>([]);
  readonly busy = signal(false);
  readonly sent = signal(false);
  readonly lastQuestion = computed(() => this.lines().filter((l) => l.role === 'user').at(-1)?.text ?? '');

  private get url(): string {
    try {
      // Tests on this computer only.
      if (['localhost', '127.0.0.1'].includes(this.document.location.hostname)) return localStorage.getItem('siteChatUrl') ?? '';
    } catch { /* no storage */ }
    return environment.siteChatUrl;
  }
  private get dealerId(): string { return this.dealer.site()?.id || environment.defaultDealerSlug; }

  /** Text, not JSON, as the content type: the browser then sends it in one go. */
  private async call<T>(data: Record<string, unknown>, ms: number): Promise<T & { error?: string }> {
    const r = await fetch(this.url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ dealerId: this.dealerId, ...data }), signal: AbortSignal.timeout(ms), credentials: 'omit' });
    return (await r.json()) as T & { error?: string };
  }

  async look(): Promise<void> {
    if (!this.url || this.on()) return;
    try {
      const s = await this.call<{ on?: boolean; test?: boolean }>({ action: 'status' }, 10_000);
      this.demo.set(s.test === true);
      this.on.set(s.on === true);
    } catch { /* no chat; the website works as before */ }
  }

  async ask(text: string, carId: string): Promise<void> {
    if (this.busy()) return;
    this.lines.update((l) => [...l, { role: 'user', text }]);
    this.busy.set(true);
    const sorry: ChatLine = { role: 'assistant', text: `Sorry, I could not answer just now. Please try again, or call us on ${this.dealer.phone()}.`, contact: true, failed: true };
    try {
      // A question that got no answer goes out with the next one, so the two sides still take turns.
      const said: { role: string; text: string }[] = [];
      for (const l of this.lines()) {
        if (l.failed) continue;
        const last = said.at(-1);
        if (last?.role === l.role) last.text = `${last.text}\n${l.text}`.slice(-600); else said.push({ role: l.role, text: l.text });
      }
      const r = await this.call<{ text?: string; cars?: string[]; contact?: boolean }>({ action: 'ask', messages: said, carId }, 80_000);
      this.lines.update((l) => [...l, r.text ? { role: 'assistant', text: r.text, cars: r.cars ?? [], contact: r.contact === true } : { ...sorry, text: r.error || sorry.text }]);
    } catch {
      this.lines.update((l) => [...l, sorry]);
    } finally {
      this.busy.set(false);
    }
  }

  /** The visitor's details, to the dealer's enquiries. Never sent to the AI. Returns what went wrong, or ''. */
  async enquire(d: ChatDetails, carId: string): Promise<string> {
    try {
      const r = await this.call<{ ok?: boolean }>({ action: 'enquiry', ...d, carId, page: this.document.location.pathname.slice(0, 200) }, 30_000);
      if (r.ok) { this.sent.set(true); return ''; }
      return r.error || 'That did not send. Please try again.';
    } catch {
      return `That did not send. Please try again, or call us on ${this.dealer.phone()}.`;
    }
  }
}
