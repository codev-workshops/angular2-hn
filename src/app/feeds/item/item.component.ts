import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { Story } from '../../shared/models/story';
import { RatingSummary } from '../../shared/models/rating';

import { HackerNewsAPIService } from '../../shared/services/hackernews-api.service';
import { SettingsService } from '../../shared/services/settings.service';
import { Settings } from '../../shared/models/settings';

@Component({
  selector: 'item',
  templateUrl: './item.component.html',
  styleUrls: ['./item.component.scss']
})
export class ItemComponent implements OnInit, OnDestroy {
  @Input() item: Story;
  @Input() rating: RatingSummary;
  settings: Settings;
  savingRating = false;
  rateSub: Subscription;

  constructor(
    private _settingsService: SettingsService,
    private hackerNewsAPIService: HackerNewsAPIService
  ) {
    this.settings = this._settingsService.settings;
  }

  ngOnInit() {}

  ngOnDestroy() {
    if (this.rateSub) {
      this.rateSub.unsubscribe();
    }
  }

  onRate(rating: number) {
    this.savingRating = true;
    this.rateSub = this.hackerNewsAPIService.rateItem(this.item.id, rating).subscribe(
      summary => {
        this.rating = summary;
        this.savingRating = false;
      },
      () => this.savingRating = false
    );
  }

  get hasUrl(): boolean {
    return this.item.url.indexOf('http') === 0;
  }

}
