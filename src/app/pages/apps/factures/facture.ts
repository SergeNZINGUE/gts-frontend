import { Mission } from '../missions/mission';
import { Reglement } from './reglement';

export interface LocationSummary {
  id: number;
  codeLocation: string;
  siteLocation: string;
  codeEngin: string;
}

export interface Facture {
  id?: number;
  dateEmission?: string;
  tauxTVA?: number;
  etatPaiement?: string; // BROUILLON, VALIDEE, PAYEE
  dateCreation?: string;
  dateModification?: string;

  locations?: LocationSummary[];
  clientId?: number;
  clientNom?: string;

  montantHT?: number;
  montantTTC?: number;

  missionsFacturees?: Mission[];
  reglements?: Reglement[];
}
