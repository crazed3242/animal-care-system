import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { PostFocusService } from './core/services/post-focus.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
  styles: ':host { display: block; min-height: 100vh; }'
})
export class App {
  authService = inject(AuthService);
  private postFocusService = inject(PostFocusService);
}
