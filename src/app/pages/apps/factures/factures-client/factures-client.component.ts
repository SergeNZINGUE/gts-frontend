import { AfterViewInit, Component, OnInit, ViewChild } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NgClass } from '@angular/common';
import { map, startWith } from 'rxjs/operators';
import { Observable } from 'rxjs';
import { MaterialModule } from 'src/app/material.module';
import { FacturesService } from 'src/app/services/apps/factures/factures.service';
import { ClientsService } from 'src/app/services/apps/clients/clients.service';
import { Facture } from '../facture';
import { Client } from '../../clients/client';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

@Component({
  selector: 'app-factures-client',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MaterialModule, DatePipe, NgClass],
  providers: [DatePipe],
  templateUrl: './factures-client.component.html',
  styleUrl: './factures-client.component.scss',
})
export class FacturesClientComponent implements OnInit, AfterViewInit {
  @ViewChild(MatPaginator) paginator: MatPaginator = Object.create(null);

  displayedColumns: string[] = [
    'id',
    'codeLocation',
    'codeEngin',
    'siteLocation',
    'dateEmission',
    'montantHT',
    'montantTTC',
    'etatPaiement',
    'actions',
  ];

  clientCtrl = new FormControl<Client | string>('');
  filteredClients$!: Observable<Client[]>;

  allClients: Client[] = [];
  allFactures: Facture[] = [];
  selectedClient: Client | null = null;

  dataSource = new MatTableDataSource<Facture>([]);

  totalFactures = 0;
  totalTTC = 0;
  facturesImpayees = 0;
  facturesPayees = 0;

  selectedEtat = 'All';
  readonly months = [
    { value: 1,  label: 'Janvier' },
    { value: 2,  label: 'Février' },
    { value: 3,  label: 'Mars' },
    { value: 4,  label: 'Avril' },
    { value: 5,  label: 'Mai' },
    { value: 6,  label: 'Juin' },
    { value: 7,  label: 'Juillet' },
    { value: 8,  label: 'Août' },
    { value: 9,  label: 'Septembre' },
    { value: 10, label: 'Octobre' },
    { value: 11, label: 'Novembre' },
    { value: 12, label: 'Décembre' },
  ];
  selectedMonth = 0;
  selectedYear = 0;

  constructor(
    private facturesService: FacturesService,
    private clientsService: ClientsService,
    private router: Router,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.clientsService.getClients().subscribe({
      next: (clients) => {
        this.allClients = clients;
        this._setupAutocomplete();
      },
    });
    this.facturesService.getFactures().subscribe({
      next: (factures) => { this.allFactures = factures; },
    });
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
  }

  private _setupAutocomplete(): void {
    this.filteredClients$ = this.clientCtrl.valueChanges.pipe(
      startWith(''),
      map((value) => {
        const name = typeof value === 'string' ? value : this._clientLabel(value);
        return name ? this._filterClients(name) : this.allClients.slice();
      })
    );
  }

  private _filterClients(value: string): Client[] {
    const filter = value.toLowerCase();
    return this.allClients.filter(
      (c) =>
        (c.nameClient || '').toLowerCase().includes(filter) ||
        (c.raison_sociale || '').toLowerCase().includes(filter) ||
        (c.codeClient || '').toLowerCase().includes(filter)
    );
  }

  _clientLabel(client: Client | null | string): string {
    if (!client || typeof client === 'string') return '';
    return client.nameClient || client.raison_sociale || `Client #${client.id}`;
  }

  onClientSelected(client: Client): void {
    this.selectedClient = client;
    this.selectedEtat = 'All';
    this.selectedMonth = 0;
    this.selectedYear = 0;
    this._applyFilters();
  }

  clearClient(): void {
    this.selectedClient = null;
    this.clientCtrl.setValue('');
    this.dataSource.data = [];
    this._resetKpis([]);
  }

  get availableYears(): number[] {
    const years = new Set<number>();
    this.dataSource.data.forEach((f) => {
      if (f.dateEmission) years.add(new Date(f.dateEmission).getFullYear());
    });
    return Array.from(years).sort((a, b) => b - a);
  }

  applyEtatFilter(etat: string): void {
    this.selectedEtat = etat;
    this._applyFilters();
  }

  applyPeriodFilter(): void {
    this._applyFilters();
  }

  clearFilters(): void {
    this.selectedEtat = 'All';
    this.selectedMonth = 0;
    this.selectedYear = 0;
    this._applyFilters();
  }

  private _applyFilters(): void {
    if (!this.selectedClient) return;
    const base = this.allFactures.filter((f) => f.clientId === this.selectedClient!.id);

    const filtered = base.filter((f) => {
      const matchEtat = this.selectedEtat === 'All' || f.etatPaiement === this.selectedEtat;
      let matchPeriod = true;
      if (this.selectedYear !== 0 || this.selectedMonth !== 0) {
        const date = f.dateEmission ? new Date(f.dateEmission) : null;
        if (!date) {
          matchPeriod = false;
        } else {
          if (this.selectedYear !== 0 && date.getFullYear() !== this.selectedYear) matchPeriod = false;
          if (this.selectedMonth !== 0 && date.getMonth() + 1 !== this.selectedMonth) matchPeriod = false;
        }
      }
      return matchEtat && matchPeriod;
    });

    this.dataSource.data = filtered;
    this._resetKpis(filtered);
    if (this.dataSource.paginator) this.dataSource.paginator.firstPage();
  }

  private _resetKpis(factures: Facture[]): void {
    this.totalFactures = factures.length;
    this.totalTTC = factures.reduce((s, f) => s + (f.montantTTC || 0), 0);
    this.facturesImpayees = factures.filter((f) => f.etatPaiement !== 'PAYEE').length;
    this.facturesPayees = factures.filter((f) => f.etatPaiement === 'PAYEE').length;
  }

  getLocationCodes(f: Facture): string {
    return f.locations?.map(l => l.codeLocation).join(', ') || '-';
  }

  getEnginCodes(f: Facture): string {
    return f.locations?.map(l => l.codeEngin).join(', ') || '-';
  }

  getSiteCodes(f: Facture): string {
    return f.locations?.map(l => l.siteLocation).join(', ') || '-';
  }

  openDetail(facture: Facture): void {
    this.router.navigate(['/apps/factures/detail', facture.id]);
  }

  getEtatClass(etat?: string): string {
    switch (etat) {
      case 'BROUILLON': return 'bg-gray-400';
      case 'VALIDEE':   return 'bg-blue-500';
      case 'PAYEE':     return 'bg-green-500';
      default:          return 'bg-gray-300';
    }
  }

  exportPDF(): void {
    if (!this.selectedClient) return;
    const doc = new jsPDF();
    const clientLabel = this._clientLabel(this.selectedClient);
    doc.setFontSize(14);
    doc.text(`Factures — ${clientLabel}`, 14, 15);

    autoTable(doc, {
      startY: 22,
      head: [['N° Facture', 'Location', 'Engin', 'Site', 'Date émission', 'Montant HT', 'Montant TTC', 'État']],
      body: this.dataSource.data.map((f) => [
        `FAC-${f.id}`,
        this.getLocationCodes(f),
        this.getEnginCodes(f),
        this.getSiteCodes(f),
        f.dateEmission ? new Date(f.dateEmission).toLocaleDateString('fr-FR') : '-',
        `${(f.montantHT || 0).toLocaleString('fr-FR')} FCFA`,
        `${(f.montantTTC || 0).toLocaleString('fr-FR')} FCFA`,
        f.etatPaiement || '-',
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [63, 81, 181] },
    });

    doc.save(`factures-${clientLabel}.pdf`);
  }

  exportXLSX(): void {
    if (!this.selectedClient) return;
    const clientLabel = this._clientLabel(this.selectedClient);
    const data = this.dataSource.data.map((f) => ({
      'N° Facture': `FAC-${f.id}`,
      'Location': this.getLocationCodes(f),
      'Engin': this.getEnginCodes(f),
      'Site': this.getSiteCodes(f),
      'Date émission': f.dateEmission ? new Date(f.dateEmission).toLocaleDateString('fr-FR') : '-',
      'Montant HT (FCFA)': f.montantHT || 0,
      'Montant TTC (FCFA)': f.montantTTC || 0,
      'État': f.etatPaiement || '-',
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Factures');
    XLSX.writeFile(wb, `factures-${clientLabel}.xlsx`);
  }
}
