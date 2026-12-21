import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-verdict',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './verdict.component.html',
  styleUrl: './verdict.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerdictComponent {}
