import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-star-rating',
  templateUrl: './star-rating.component.html',
  styleUrls: ['./star-rating.component.scss']
})
export class StarRatingComponent {
  @Input() average = 0;
  @Input() count = 0;
  @Input() userRating: number | null = null;
  @Input() disabled = false;
  @Output() rate = new EventEmitter<number>();

  readonly stars = [1, 2, 3, 4, 5];
  hovered = 0;

  get displayValue(): number {
    return this.hovered || this.userRating || Math.round(this.average);
  }

  onRate(star: number) {
    if (!this.disabled) {
      this.rate.emit(star);
    }
  }
}
