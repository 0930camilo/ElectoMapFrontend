import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  PLATFORM_ID,
  SimpleChanges,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { LayerGroup, Map as LeafletMap } from 'leaflet';
import { Cabecera } from '../../../module/cabeceras/model/cabecera.model';

interface LocationResult {
  id: string;
  label: string;
  coordinates: [number, number];
}

@Component({
  selector: 'app-cabeceras-map',
  imports: [FormsModule],
  templateUrl: './cabeceras-map.html',
  styleUrl: './cabeceras-map.css',
})
export class CabecerasMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() cabeceras: Cabecera[] = [];
  @Input() selectionMode = false;
  @Input() selectedCoordinates: [number, number] | null = null;
  @Input() focusedCabeceraId: number | null = null;
  @Output() pointSelected = new EventEmitter<[number, number]>();
  @Output() cabeceraSelected = new EventEmitter<Cabecera>();
  @ViewChild('mapElement', { static: true }) private mapElement!: ElementRef<HTMLDivElement>;

  searchQuery = '';
  readonly searchingLocation = signal(false);
  readonly locationSearchError = signal('');
  readonly locationResults = signal<LocationResult[]>([]);
  private readonly platformId = inject(PLATFORM_ID);
  private leaflet?: typeof import('leaflet');
  private map?: LeafletMap;
  private markers?: LayerGroup;
  private selectedMarker?: LayerGroup;
  private clickedCabeceraId: number | null = null;
  private static lastGeocodingRequestAt = 0;
  private searchController?: AbortController;

  get geolocatedCabeceras(): Cabecera[] {
    return this.cabeceras.filter(cabecera => this.coordinatesFor(cabecera) !== null);
  }

  get selectedCabecera(): Cabecera | null {
    const selectedId = this.focusedCabeceraId ?? this.clickedCabeceraId;
    return this.cabeceras.find(cabecera => cabecera.id === selectedId) ?? null;
  }

  hasCoordinates(cabecera: Cabecera): boolean {
    return this.coordinatesFor(cabecera) !== null;
  }

  ngAfterViewInit(): void {
    if (isPlatformBrowser(this.platformId)) void this.initializeMap();
  }

  ngOnChanges(_changes: SimpleChanges): void {
    this.renderMarkers();
    if (_changes['focusedCabeceraId'] && this.focusedCabeceraId !== null) {
      this.focusCabecera(this.focusedCabeceraId);
      if (isPlatformBrowser(this.platformId)) {
        this.mapElement.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  ngOnDestroy(): void {
    this.searchController?.abort();
    this.map?.remove();
  }

  async searchLocation(): Promise<void> {
    const query = this.searchQuery.trim();
    this.locationSearchError.set('');
    this.locationResults.set([]);

    if (query.length < 3) {
      this.locationSearchError.set('Escribe al menos 3 caracteres para buscar un lugar.');
      return;
    }

    this.searchController?.abort();
    const controller = new AbortController();
    this.searchController = controller;
    this.searchingLocation.set(true);

    try {
      const wait = Math.max(0, 1000 - (Date.now() - CabecerasMapComponent.lastGeocodingRequestAt));
      if (wait) await new Promise(resolve => setTimeout(resolve, wait));
      if (controller.signal.aborted) return;

      CabecerasMapComponent.lastGeocodingRequestAt = Date.now();
      const params = new URLSearchParams({
        q: query,
        format: 'jsonv2',
        limit: '5',
        addressdetails: '1',
        'accept-language': 'es',
      });
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error('location-search-failed');

      const results = this.parseLocationResults(await response.json());
      this.locationResults.set(results);
      if (!results.length) this.locationSearchError.set('No se encontraron lugares. Prueba con otro nombre.');
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return;
      this.locationSearchError.set('No fue posible buscar el lugar. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      if (this.searchController === controller) {
        this.searchController = undefined;
        this.searchingLocation.set(false);
      }
    }
  }

  centerOnResult(result: LocationResult): void {
    this.map?.setView(result.coordinates, 15, { animate: true });
  }

  private focusCabecera(id: number): void {
    const cabecera = this.cabeceras.find(item => item.id === id);
    const coordinates = cabecera ? this.coordinatesFor(cabecera) : null;
    if (coordinates) this.map?.flyTo(coordinates, Math.max(this.map.getZoom(), 14), { duration: 0.8 });
  }

  private async initializeMap(): Promise<void> {
    const leaflet = await import('leaflet');
    this.leaflet = leaflet;
    const referenceCoordinates = this.geolocatedCabeceras
      .map(cabecera => this.coordinatesFor(cabecera))
      .find((coordinates): coordinates is [number, number] => coordinates !== null);
    const initialCoordinates: [number, number] = this.selectionMode
      ? this.selectedCoordinates ?? referenceCoordinates ?? [4.5709, -74.2973]
      : [4.5709, -74.2973];
    this.map = leaflet.map(this.mapElement.nativeElement, {
      dragging: true,
      touchZoom: true,
      doubleClickZoom: true,
      boxZoom: true,
      keyboard: true,
      scrollWheelZoom: true,
      zoomDelta: 0.5,
      zoomSnap: 0.25,
      wheelPxPerZoomLevel: 80,
      inertia: true,
    })
      .setView(initialCoordinates, this.selectionMode ? 12 : 5);
    leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(this.map);
    this.markers = leaflet.layerGroup().addTo(this.map);
    this.selectedMarker = leaflet.layerGroup().addTo(this.map);
    this.map.on('click', event => {
      if (this.selectionMode) this.pointSelected.emit([event.latlng.lat, event.latlng.lng]);
    });
    this.renderMarkers();
  }

  private renderMarkers(): void {
    if (!this.leaflet || !this.map || !this.markers || !this.selectedMarker) return;

    this.markers.clearLayers();
    this.selectedMarker.clearLayers();
    const positioned = this.geolocatedCabeceras;
    for (const cabecera of positioned) {
      const coordinates = this.coordinatesFor(cabecera);
      if (!coordinates) continue;

      const popup = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = cabecera.nombre;
      popup.append(name);

      if (cabecera.zona) {
        const zone = document.createElement('p');
        zone.textContent = cabecera.zona;
        popup.append(zone);
      }

      const marker = this.leaflet.circleMarker(coordinates, {
        color: '#ffffff',
        fillColor: '#6055d9',
        fillOpacity: 0.95,
        radius: 8,
        weight: 2,
      }).bindPopup(popup).addTo(this.markers);
      marker.on('click', () => {
        this.clickedCabeceraId = cabecera.id;
        this.cabeceraSelected.emit(cabecera);
      });
    }

    if (this.selectionMode && this.selectedCoordinates) {
      this.leaflet.circleMarker(this.selectedCoordinates, {
        color: '#ffffff',
        fillColor: '#e34f65',
        fillOpacity: 1,
        radius: 10,
        weight: 3,
      }).bindPopup('Ubicación seleccionada').addTo(this.selectedMarker);
    }

    if (this.selectionMode) return;

    if (positioned.length === 1) {
      const coordinates = this.coordinatesFor(positioned[0]);
      if (coordinates) this.map.setView(coordinates, 12);
    } else if (positioned.length > 1) {
      const bounds = this.leaflet.latLngBounds(
        positioned.map(cabecera => this.coordinatesFor(cabecera)!),
      );
      this.map.fitBounds(bounds, { maxZoom: 12, padding: [24, 24] });
    }
  }

  private coordinatesFor(cabecera: Cabecera): [number, number] | null {
    const latitude = cabecera.latitud;
    const longitude = cabecera.longitud;
    if (
      typeof latitude !== 'number'
      || typeof longitude !== 'number'
      || !Number.isFinite(latitude)
      || !Number.isFinite(longitude)
      || latitude < -90
      || latitude > 90
      || longitude < -180
      || longitude > 180
    ) return null;

    return [latitude, longitude];
  }

  private parseLocationResults(data: unknown): LocationResult[] {
    if (!Array.isArray(data)) return [];

    return data.flatMap((item: unknown, index: number) => {
      if (!this.isRecord(item)) return [];
      const result = item;
      const latitude = Number(result['lat']);
      const longitude = Number(result['lon']);
      if (
        typeof result['display_name'] !== 'string'
        || !Number.isFinite(latitude)
        || !Number.isFinite(longitude)
        || latitude < -90 || latitude > 90
        || longitude < -180 || longitude > 180
      ) return [];

      return [{
        id: String(result['place_id'] ?? index),
        label: result['display_name'],
        coordinates: [latitude, longitude] as [number, number],
      }];
    });
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
  }
}
