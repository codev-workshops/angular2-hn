import { Component, OnDestroy, OnInit } from '@angular/core';
import { Observable } from 'rxjs';
import { Subscription } from 'rxjs';
import { ActivatedRoute } from '@angular/router';

import { HackerNewsAPIService } from '../../shared/services/hackernews-api.service';
import { Story } from '../../shared/models/story';
import { RatingSummary } from '../../shared/models/rating';

@Component({
  selector: 'app-feed',
  templateUrl: './feed.component.html',
  styleUrls: ['./feed.component.scss']
})

export class FeedComponent implements OnInit, OnDestroy {
  typeSub: Subscription;
  pageSub: Subscription;
  ratingsSub: Subscription;
  items: Story[];
  ratings: { [itemId: number]: RatingSummary } = {};
  feedType: string;
  pageNum: number;
  listStart: number;
  errorMessage = '';

  constructor(
    private _hackerNewsAPIService: HackerNewsAPIService,
    private route: ActivatedRoute
  ) { }

  ngOnInit() {
    this.typeSub = this.route
      .data
      .subscribe(data => {
        this.feedType = (data as any).feedType;
      });

    this.pageSub = this.route.params.subscribe(params => {
      this.pageNum = params['page'] ? +params['page'] : 1;
      this._hackerNewsAPIService.fetchFeed(this.feedType, this.pageNum)
        .subscribe(
          items => {
            this.items = items;
            this.loadRatings(items);
          },
          error => this.errorMessage = 'Could not load ' + this.feedType + ' stories.',
          () => {
            this.listStart = ((this.pageNum - 1) * 30) + 1;
            window.scrollTo(0, 0);
          }
        );
    });
  }

  ngOnDestroy() {
    if (this.ratingsSub) {
      this.ratingsSub.unsubscribe();
    }
  }

  loadRatings(items: Story[]) {
    if (this.ratingsSub) {
      this.ratingsSub.unsubscribe();
    }
    this.ratings = {};
    const ratableIds = items.filter(item => item.type !== 'job').map(item => item.id);
    if (ratableIds.length === 0) {
      return;
    }
    this.ratingsSub = this._hackerNewsAPIService.fetchRatings(ratableIds).subscribe(
      summaries => summaries.forEach(summary => this.ratings[summary.itemId] = summary),
      () => this.ratings = {}
    );
  }
}
