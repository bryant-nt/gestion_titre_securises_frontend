import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DialogueComponent } from './shared/components/dialogue.component';
import { ToastsComponent } from './shared/components/toasts.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ToastsComponent, DialogueComponent],
  template: `<router-outlet /><app-toasts /><app-dialogue />`
})
export class AppComponent {}
