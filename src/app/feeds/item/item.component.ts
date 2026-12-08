import { Component, Input, OnInit } from '@angular/core';
import { Story } from '../../shared/models/story';

import { SettingsService } from '../../shared/services/settings.service';
import { Settings } from '../../shared/models/settings';
import { RatingSummary } from '../../shared/models/rating';
import { HackerNewsAPIService } from '../../shared/services/hackernews-api.service';

@Component({
  selector: 'item',
  templateUrl: './item.component.html',
  styleUrls: ['./item.component.scss']
})
export class ItemComponent implements OnInit {
  @Input() item: Story;
  @Input() rating: RatingSummary;
  settings: Settings;
  savingRating = false;
  ratingError = false;

  constructor(
    private _settingsService: SettingsService,
    private hackerNewsAPIService: HackerNewsAPIService
  ) {
    this.settings = this._settingsService.settings;
  }

  ngOnInit() {}

  onRate(star: number) {
    this.savingRating = true;
    this.ratingError = false;
    this.hackerNewsAPIService.rateItem(this.item.id, star).subscribe(
      rating => {
        this.rating = rating;
        this.savingRating = false;
      },
      () => {
        this.ratingError = true;
        this.savingRating = false;
      }
    );
  }

  get hasUrl(): boolean {
    return this.item.url.indexOf('http') === 0;
  }

}
