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
} from '@angular/core';
import type { LayerGroup, Map as LeafletMap } from 'leaflet';
import { Cabecera } from '../../../module/cabeceras/model/cabecera.model';

@Component({
  selector: 'app-cabeceras-map',
  templateUrl: './cabeceras-map.html',
  styleUrl: './cabeceras-map.css',
})
export class CabecerasMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() cabeceras: Cabecera[] = [];
  @Input() selectionMode = false;
  @Input() selectedCoordinates: [number, number] | null = null;
  @Output() pointSelected = new EventEmitter<[number, number]>();
  @ViewChild('mapElement', { static: true }) private mapElement!: ElementRef<HTMLDivElement>;

  private readonly platformId = inject(PLATFORM_ID);
  private leaflet?: typeof import('leaflet');
  private map?: LeafletMap;
  private markers?: LayerGroup;
  private selectedMarker?: LayerGroup;

  get geolocatedCabeceras(): Cabecera[] {
    return this.cabeceras.filter(cabecera => this.coordinatesFor(cabecera) !== null);
  }

  ngAfterViewInit(): void {
    if (isPlatformBrowser(this.platformId)) void this.initializeMap();
  }

  ngOnChanges(_changes: SimpleChanges): void {
    this.renderMarkers();
  }

  ngOnDestroy(): void {
    this.map?.remove();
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

      this.leaflet.circleMarker(coordinates, {
        color: '#ffffff',
        fillColor: '#6055d9',
        fillOpacity: 0.95,
        radius: 8,
        weight: 2,
      }).bindPopup(popup).addTo(this.markers);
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
}
