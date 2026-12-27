import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

@Component({
  selector: 'app-safe-img',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!failed()) {
      <img
        [src]="src()"
        [attr.srcset]="srcset() ?? null"
        [attr.sizes]="sizes() ?? null"
        [alt]="alt()"
        [class]="imgClass()"
        [attr.width]="width() ?? null"
        [attr.height]="height() ?? null"
        [attr.loading]="loading()"
        [attr.decoding]="decoding()"
        [attr.fetchpriority]="fetchpriority() ?? null"
        referrerpolicy="no-referrer"
        (error)="failed.set(true)"
      />
    } @else {
      <div
        class="w-full h-full flex items-center justify-center p-6 text-center rounded-[inherit]"
        style="background-color: var(--bg-soft); color: var(--muted);"
        role="img"
        [attr.aria-label]="alt()"
      >
        <span class="th-small font-medium leading-relaxed">{{ alt() }}</span>
      </div>
    }
  `,
})
export class SafeImgComponent {
  readonly src = input.required<string>();
  readonly srcset = input<string | undefined>(undefined);
  readonly sizes = input<string | undefined>(undefined);
  readonly alt = input.required<string>();
  readonly imgClass = input<string>('w-full h-full object-cover');
  readonly width = input<number | undefined>(undefined);
  readonly height = input<number | undefined>(undefined);
  readonly loading = input<'lazy' | 'eager'>('lazy');
  readonly decoding = input<'async' | 'sync' | 'auto'>('async');
  readonly fetchpriority = input<'high' | 'low' | 'auto' | undefined>(undefined);
  protected readonly failed = signal(false);
}
