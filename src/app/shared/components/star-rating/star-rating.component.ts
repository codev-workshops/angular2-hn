import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-star-rating',
  templateUrl: './star-rating.component.html',
  styleUrls: ['./star-rating.component.scss']
})
export class StarRatingComponent {
  readonly stars = [1, 2, 3, 4, 5];

  @Input() rating = 0;
  @Input() readonly = false;
  @Output() ratingChange = new EventEmitter<number>();

  hoveredRating = 0;

  onStarEnter(star: number): void {
    if (!this.readonly) {
      this.hoveredRating = star;
    }
  }

  onStarsLeave(): void {
    this.hoveredRating = 0;
  }

  selectStar(star: number): void {
    if (this.readonly || star < 1 || star > 5) {
      return;
    }
    this.rating = star;
    this.ratingChange.emit(star);
  }

  isFilled(star: number): boolean {
    const active = this.hoveredRating || this.rating;
    return star <= active;
  }
}
