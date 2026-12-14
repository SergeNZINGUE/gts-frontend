import { Reglement } from './reglement';

export interface MissionAnnexe {
  id?: number;
  codeMission?: string;
  lieuMission?: string;
  nbHeures?: number;
  tarifHoraireApplique?: number;
  sousTotal?: number;
  statutMission?: string;
}

export interface LocationLigne {
  id: number;
  codeLocation: string;
  siteLocation: string;
  designationEngin: string;
  immatriculationEngin: string;
  coutUnitaire: number;
  uniteFacturation: string;  // "Jour" | "Heure"
  quantite: number;
  coutTotal: number;
  missions: MissionAnnexe[];
}

export interface Facture {
  id?: number;
  dateEmission?: string;
  tauxTVA?: number;
  etatPaiement?: string; // BROUILLON, VALIDEE, PAYEE
  dateCreation?: string;
  dateModification?: string;

  locations?: LocationLigne[];
  clientId?: number;
  clientNom?: string;

  montantHT?: number;
  montantTTC?: number;

  reglements?: Reglement[];
}
