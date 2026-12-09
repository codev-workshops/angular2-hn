import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { Story } from '../../shared/models/story';

import { SettingsService } from '../../shared/services/settings.service';
import { RatingsService } from '../../shared/services/ratings.service';
import { Settings } from '../../shared/models/settings';

@Component({
  selector: 'item',
  templateUrl: './item.component.html',
  styleUrls: ['./item.component.scss']
})
export class ItemComponent implements OnInit, OnDestroy {
  @Input() item: Story;
  settings: Settings;
  currentRating = 0;
  private ratingsSub: Subscription;

  constructor(
    private _settingsService: SettingsService,
    private ratingsService: RatingsService
  ) {
    this.settings = this._settingsService.settings;
  }

  ngOnInit() {
    if (this.item) {
      this.currentRating = this.ratingsService.getRating(this.item.id);
    }
    this.ratingsSub = this.ratingsService.ratings$.subscribe(ratings => {
      if (this.item) {
        this.currentRating = ratings[this.item.id] || 0;
      }
    });
  }

  ngOnDestroy() {
    if (this.ratingsSub) {
      this.ratingsSub.unsubscribe();
    }
  }

  onRatingChange(rating: number): void {
    if (!this.item) {
      return;
    }
    this.currentRating = rating;
    this.ratingsService.setRating(this.item.id, rating).subscribe();
  }

  get hasUrl(): boolean {
    return this.item.url.indexOf('http') === 0;
  }

}
