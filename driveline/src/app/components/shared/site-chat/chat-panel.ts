import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DialogFocusDirective } from '../../../directives/dialog-focus.directive';
import type { Vehicle } from '../../../models/vehicle.model';
import { ThumbPipe } from '../../../pipes/thumb.pipe';
import { DealerContextService } from '../../../services/dealer-context.service';
import { SiteChatService } from '../../../services/site-chat.service';
import { VehicleService } from '../../../services/vehicle.service';

/** The chat window: the talk, the cars it names, and a short form for a visitor who wants a reply. */
@Component({
  selector: 'app-chat-panel',
  imports: [FormsModule, RouterLink, ThumbPipe, DialogFocusDirective],
  templateUrl: './chat-panel.html',
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class ChatPanelComponent {
  protected readonly chat = inject(SiteChatService);
  protected readonly dealer = inject(DealerContextService);
  private readonly vehicles = inject(VehicleService);
  private readonly document = inject(DOCUMENT);
  readonly carId = input('');
  readonly closed = output<void>();
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');

  readonly draft = signal('');
  readonly form = signal(false);
  readonly sending = signal(false);
  readonly problem = signal('');
  name = ''; email = ''; phone = ''; message = '';

  readonly car = computed(() => (this.carId() ? this.vehicles.getVehicleById(this.carId()) : undefined));
  readonly starters = computed(() => this.car()
    ? ['Tell me about this car', 'Has it had any problems?', 'Can I come and see it?']
    : ['Automatic cars under £8,000', 'Which cars have 7 seats?', 'When are you open?']);

  constructor() {
    const win = this.document.defaultView;
    // On a phone the keyboard covers the page: the window keeps to the part that can be seen.
    const fit = () => { const v = win?.visualViewport; if (v) { const s = this.document.documentElement.style; s.setProperty('--chat-height', `${v.height}px`); s.setProperty('--chat-top', `${v.offsetTop}px`); } };
    afterNextRender(() => { fit(); win?.visualViewport?.addEventListener('resize', fit); win?.visualViewport?.addEventListener('scroll', fit); });
    inject(DestroyRef).onDestroy(() => { win?.visualViewport?.removeEventListener('resize', fit); win?.visualViewport?.removeEventListener('scroll', fit); });
    effect(() => {
      this.chat.lines(); this.chat.busy(); this.form(); this.chat.sent();
      const box = this.log()?.nativeElement;
      if (box) setTimeout(() => { const last = box.querySelector<HTMLElement>('[data-last]'); box.scrollTop = last && !this.chat.busy() && !this.form() ? last.offsetTop - 12 : box.scrollHeight; }, 30);
    });
  }

  carsOf(ids: string[] | undefined): Vehicle[] {
    return (ids ?? []).map((id) => this.vehicles.getVehicleById(id)).filter((v): v is Vehicle => !!v);
  }
  price = (n: number): string => (n ? `£${n.toLocaleString('en-GB')}` : 'Price on request');
  miles = (n: number): string => `${n.toLocaleString('en-GB')} miles`;

  send(text = this.draft()): void {
    const t = text.trim().slice(0, 600);
    if (!t || this.chat.busy()) return;
    this.draft.set(''); this.form.set(false);
    void this.chat.ask(t, this.carId());
  }
  enter(e: Event): void {
    const k = e as KeyboardEvent;
    if (k.shiftKey || k.isComposing) return;
    k.preventDefault(); this.send();
  }
  openForm(): void {
    this.message = this.chat.lastQuestion(); this.problem.set(''); this.chat.sent.set(false); this.form.set(true);
    setTimeout(() => this.document.getElementById('chat-name')?.focus(), 60);
  }
  /** On a phone the window covers the page, so opening a car closes it. */
  follow(): void { if (this.document.defaultView?.matchMedia('(max-width: 639px)').matches) this.closed.emit(); }

  async submit(): Promise<void> {
    if (this.sending()) return;
    if (!this.name.trim()) { this.problem.set('Please tell us your name.'); return; }
    if (!this.email.trim() && !this.phone.trim()) { this.problem.set('Please give an email address or a mobile number, so we can reply.'); return; }
    this.sending.set(true); this.problem.set('');
    // The car on the page, else the only car the last answer was about.
    const named = this.chat.lines().filter((l) => l.cars?.length).at(-1)?.cars ?? [];
    const wrong = await this.chat.enquire({ name: this.name.trim(), email: this.email.trim(), phone: this.phone.trim(), message: this.message.trim() }, this.carId() || (named.length === 1 ? named[0] : ''));
    this.sending.set(false);
    if (wrong) this.problem.set(wrong); else { this.form.set(false); this.name = this.email = this.phone = this.message = ''; }
  }
}
