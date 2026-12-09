import { Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { Subscription } from 'rxjs';

import { StarRatingService } from '../../services/star-rating.service';

@Component({
  selector: 'app-star-rating',
  templateUrl: './star-rating.component.html',
  styleUrls: ['./star-rating.component.scss']
})
export class StarRatingComponent implements OnInit, OnChanges, OnDestroy {
  @Input() itemId: number;

  stars = [1, 2, 3, 4, 5];
  rating = 0;
  hoveredRating = 0;

  private ratingSub: Subscription;
  private saveSub: Subscription;

  constructor(private starRatingService: StarRatingService) {}

  ngOnInit(): void {
    this.subscribeToRating();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.itemId && !changes.itemId.firstChange) {
      this.subscribeToRating();
    }
  }

  ngOnDestroy(): void {
    if (this.ratingSub) {
      this.ratingSub.unsubscribe();
    }
    if (this.saveSub) {
      this.saveSub.unsubscribe();
    }
  }

  isFilled(star: number): boolean {
    const activeRating = this.hoveredRating || this.rating;
    return star <= activeRating;
  }

  onHoverStar(star: number): void {
    this.hoveredRating = star;
  }

  onLeaveStars(): void {
    this.hoveredRating = 0;
  }

  onSelectStar(star: number): void {
    if (!this.itemId) {
      return;
    }
    if (this.saveSub) {
      this.saveSub.unsubscribe();
    }
    this.saveSub = this.starRatingService.setRating(this.itemId, star).subscribe();
  }

  private subscribeToRating(): void {
    if (this.ratingSub) {
      this.ratingSub.unsubscribe();
    }
    if (!this.itemId) {
      this.rating = 0;
      return;
    }
    this.ratingSub = this.starRatingService.getRating$(this.itemId).subscribe(rating => {
      this.rating = rating;
    });
  }
}
