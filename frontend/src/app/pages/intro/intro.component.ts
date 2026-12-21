import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GaugeComponent } from '../../shared/gauge/gauge.component';

@Component({
  selector: 'app-intro',
  standalone: true,
  imports: [RouterLink, GaugeComponent],
  templateUrl: './intro.component.html',
  styleUrl: './intro.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sheet' },
})
export class IntroComponent {}
