import { Routes } from '@angular/router';
import { ConsultationComponent } from './pages/consultation/consultation.component';
import { ErrorPageComponent } from './pages/error-page/error-page.component';
import { IntroComponent } from './pages/intro/intro.component';
import { VerdictComponent } from './pages/verdict/verdict.component';

export const routes: Routes = [
  { path: '', component: IntroComponent, title: 'AiPocondriaco' },
  { path: 'consulto', component: ConsultationComponent, title: 'Consulto | AiPocondriaco' },
  { path: 'referto', component: VerdictComponent, title: 'Referto | AiPocondriaco' },
  { path: '**', component: ErrorPageComponent, title: 'Pagina smarrita | AiPocondriaco' },
];
