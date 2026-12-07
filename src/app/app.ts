import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BrowserTabTitleService } from './core/services/browser-tab-title.service';

@Component({
  selector: 'pych-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  private readonly browserTabTitleService = inject(BrowserTabTitleService);
  protected readonly title = signal('pychaswiatowa');
}
