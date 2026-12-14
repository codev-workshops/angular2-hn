import { Component, OnInit } from '@angular/core';
import { Observable } from 'rxjs';
import { Subscription } from 'rxjs';
import { ActivatedRoute } from '@angular/router';

import { HackerNewsAPIService } from '../../shared/services/hackernews-api.service';
import { Story } from '../../shared/models/story';

@Component({
  selector: 'app-feed',
  templateUrl: './feed.component.html',
  styleUrls: ['./feed.component.scss']
})

export class FeedComponent implements OnInit {
  typeSub: Subscription;
  pageSub: Subscription;
  items: Story[];
  feedType: string;
  pageNum: number;
  listStart: number;
  errorMessage = '';
  searchTerm = '';
  sortOrder: 'default' | 'points' | 'comments' | 'newest' = 'default';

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
      this.searchTerm = '';
      this.sortOrder = 'default';
      this._hackerNewsAPIService.fetchFeed(this.feedType, this.pageNum)
        .subscribe(
          items => this.items = items,
          error => this.errorMessage = 'Could not load ' + this.feedType + ' stories.',
          () => {
            this.listStart = ((this.pageNum - 1) * 30) + 1;
            window.scrollTo(0, 0);
          }
        );
    });
  }

  get visibleItems(): Story[] {
    if (!this.items) {
      return [];
    }

    const term = this.searchTerm.trim().toLowerCase();
    const filtered = term
      ? this.items.filter(item =>
          (item.title && item.title.toLowerCase().includes(term)) ||
          (item.domain && item.domain.toLowerCase().includes(term)) ||
          (item.user && item.user.toLowerCase().includes(term))
        )
      : this.items.slice();

    if (this.sortOrder === 'points') {
      return filtered.sort((a, b) => (b.points || 0) - (a.points || 0));
    }
    if (this.sortOrder === 'comments') {
      return filtered.sort((a, b) => (b.comments_count || 0) - (a.comments_count || 0));
    }
    if (this.sortOrder === 'newest') {
      return filtered.sort((a, b) => (b.time || 0) - (a.time || 0));
    }
    return filtered;
  }

  clearSearch() {
    this.searchTerm = '';
  }
}
