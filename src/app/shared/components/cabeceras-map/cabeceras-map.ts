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
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import type { LayerGroup, Map as LeafletMap, TileLayer } from 'leaflet';
import { environment } from '../../../../environments/environment';
import { Cabecera } from '../../../module/cabeceras/model/cabecera.model';
import { CabeceraInfluenceArea } from '../../../module/cabeceras/model/cabecera-influence-area.model';
import { Leader } from '../../../module/lideres/model/leader.model';

interface LocationResult {
  id: string;
  label: string;
  coordinates: [number, number];
}

let googleLibrariesPromise: Promise<void> | null = null;
let configuredGoogleMapsKey: string | null = null;

@Component({
  selector: 'app-cabeceras-map',
  imports: [FormsModule],
  templateUrl: './cabeceras-map.html',
  styleUrl: './cabeceras-map.css',
})
export class CabecerasMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() cabeceras: Cabecera[] = [];
  @Input() lideres: Leader[] = [];
  @Input() headingTitle = '';
  @Input() headingDescription = '';
  @Input() selectionMode = false;
  @Input() selectedCoordinates: [number, number] | null = null;
  @Input() focusedCabeceraId: number | null = null;
  @Input() markerColors: Record<number, string> = {};
  @Input() markerDetails: Record<number, string[]> = {};
  @Input() areas: CabeceraInfluenceArea[] = [];
  @Input() boundaryCoordinates: [number, number][] = [];
  @Output() pointSelected = new EventEmitter<[number, number]>();
  @Output() cabeceraSelected = new EventEmitter<Cabecera>();
  @ViewChild('mapElement', { static: true }) private mapElement!: ElementRef<HTMLDivElement>;

  searchQuery = '';
  readonly searchingLocation = signal(false);
  readonly locationSearchError = signal('');
  readonly locationResults = signal<LocationResult[]>([]);
  readonly usingGoogleMaps = signal(false);
  readonly streetViewVisible = signal(false);
  readonly streetViewError = signal('');
  readonly googleMapsLoadError = signal('');
  readonly mapInitializationError = signal('');
  readonly leafletRotationAvailable = signal(false);
  readonly satelliteView = signal(false);
  readonly mapBearing = signal(0);
  private readonly platformId = inject(PLATFORM_ID);
  private leaflet?: typeof import('leaflet');
  private map?: LeafletMap;
  private streetMapLayer?: TileLayer;
  private satelliteMapLayer?: TileLayer;
  private markers?: LayerGroup;
  private selectedMarker?: LayerGroup;
  private areaLayer?: LayerGroup;
  private mapResizeObserver?: ResizeObserver;
  private googleMap?: google.maps.Map;
  private googleMarkers: google.maps.Marker[] = [];
  private googleAreaPolygons: google.maps.Polygon[] = [];
  private googleSelectedMarker?: google.maps.Marker;
  private googleInfoWindow?: google.maps.InfoWindow;
  private googleGeocoder?: google.maps.Geocoder;
  private googleStreetViewService?: google.maps.StreetViewService;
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

  leadersFor(cabecera: Cabecera): Leader[] {
    return this.lideres.filter(leader => leader.cabeceraId === cabecera.id);
  }

  leaderNamesFor(cabecera: Cabecera): string {
    return this.leadersFor(cabecera)
      .map(leader => `${leader.nombres} ${leader.apellidos}`.trim())
      .join(', ');
  }

  get googleMapTypeLabel(): string {
    return this.googleMap?.getMapTypeId() === 'satellite' ? 'Ver mapa de calles' : 'Ver satélite';
  }

  get leafletMapTypeLabel(): string {
    return this.satelliteView() ? 'Ver mapa de calles' : 'Ver satélite';
  }

  ngAfterViewInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      void this.initializeMap().catch((error: unknown) => {
        console.error('No fue posible inicializar el mapa.', error);
        this.mapInitializationError.set('No se pudo cargar el mapa. Revisa tu conexión e inténtalo de nuevo.');
      });
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    this.renderMarkers(!!changes['cabeceras']);
    if (changes['focusedCabeceraId'] && this.focusedCabeceraId !== null) {
      this.focusCabecera(this.focusedCabeceraId);
      if (isPlatformBrowser(this.platformId)) {
        this.mapElement.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  ngOnDestroy(): void {
    this.searchController?.abort();
    this.mapResizeObserver?.disconnect();
    this.map?.remove();
    this.googleMarkers.forEach(marker => marker.setMap(null));
    this.googleAreaPolygons.forEach(polygon => polygon.setMap(null));
    this.googleSelectedMarker?.setMap(null);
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
      if (this.googleGeocoder) {
        const response = await this.googleGeocoder.geocode({
          address: query,
          componentRestrictions: { country: 'CO' },
        });
        if (controller.signal.aborted) return;
        const results = response.results.slice(0, 5).map((result, index) => ({
          id: `${result.place_id ?? 'google'}-${index}`,
          label: result.formatted_address,
          coordinates: [result.geometry.location.lat(), result.geometry.location.lng()] as [number, number],
        }));
        this.locationResults.set(results);
        if (!results.length) this.locationSearchError.set('No se encontraron lugares. Prueba con otro nombre.');
        return;
      }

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
    if (this.googleMap) {
      this.googleMap.panTo({ lat: result.coordinates[0], lng: result.coordinates[1] });
      this.googleMap.setZoom(15);
      return;
    }
    this.map?.setView(result.coordinates, 15, { animate: true });
  }

  toggleMapType(): void {
    if (!this.googleMap) return;
    this.googleMap.setMapTypeId(
      this.googleMap.getMapTypeId() === 'satellite' ? 'roadmap' : 'satellite',
    );
  }

  toggleLeafletMapType(): void {
    if (!this.map || !this.streetMapLayer || !this.satelliteMapLayer) return;

    if (this.satelliteView()) {
      this.map.removeLayer(this.satelliteMapLayer);
      this.streetMapLayer.addTo(this.map);
      this.satelliteView.set(false);
      return;
    }

    this.map.removeLayer(this.streetMapLayer);
    this.satelliteMapLayer.addTo(this.map);
    this.satelliteView.set(true);
  }

  rotateMap(degrees: number): void {
    if (this.googleMap) {
      const bearing = ((this.googleMap.getHeading() ?? 0) + degrees + 360) % 360;
      this.googleMap.setHeading(bearing);
      this.mapBearing.set(bearing);
      return;
    }

    if (!this.map || !this.leafletRotationAvailable()) return;
    const bearing = (this.map.getBearing() + degrees + 360) % 360;
    this.map.setBearing(bearing, { animate: true, duration: 0.3 });
    this.mapBearing.set(bearing);
  }

  resetMapRotation(): void {
    if (this.googleMap) {
      this.googleMap.setHeading(0);
      this.mapBearing.set(0);
      return;
    }

    if (this.leafletRotationAvailable()) {
      this.map?.resetNorth({ animate: true, duration: 0.3 });
    }
    this.mapBearing.set(0);
  }

  async toggleStreetView(): Promise<void> {
    if (!this.googleMap || !this.googleStreetViewService) return;
    this.streetViewError.set('');
    const panorama = this.googleMap.getStreetView();
    if (panorama.getVisible()) {
      panorama.setVisible(false);
      this.streetViewVisible.set(false);
      return;
    }

    const center = this.googleMap.getCenter();
    if (!center) return;

    try {
      const { data } = await this.googleStreetViewService.getPanorama({
        location: center,
        radius: 1000,
      });
      if (!data.location?.latLng) {
        this.streetViewError.set('Google Street View no tiene imágenes disponibles cerca de este punto.');
        return;
      }
      panorama.setPosition(data.location.latLng);
      panorama.setPov({ heading: 34, pitch: 0 });
      panorama.setVisible(true);
      this.streetViewVisible.set(true);
    } catch {
      this.streetViewError.set('No se pudo cargar Street View. Comprueba la clave y la API habilitada.');
    }
  }

  private focusCabecera(id: number): void {
    const cabecera = this.cabeceras.find(item => item.id === id);
    const coordinates = cabecera ? this.coordinatesFor(cabecera) : null;
    if (!coordinates) return;
    if (this.googleMap) {
      this.googleMap.panTo({ lat: coordinates[0], lng: coordinates[1] });
      this.googleMap.setZoom(Math.max(this.googleMap.getZoom() ?? 5, 14));
      return;
    }
    this.map?.flyTo(coordinates, Math.max(this.map.getZoom(), 14), { duration: 0.8 });
  }

  private async initializeMap(): Promise<void> {
    if (environment.googleMapsApiKey.trim()) {
      try {
        await this.initializeGoogleMap(environment.googleMapsApiKey.trim());
        return;
      } catch {
        this.googleMapsLoadError.set('No fue posible cargar Google Maps. Revisa la clave y las API habilitadas; se mostrará el mapa alternativo.');
      }
    }
    await this.initializeLeafletMap();
  }

  private async initializeGoogleMap(apiKey: string): Promise<void> {
    if (!googleLibrariesPromise) {
      setOptions({ key: apiKey, v: 'weekly', language: 'es', region: 'CO' });
      configuredGoogleMapsKey = apiKey;
      googleLibrariesPromise = Promise.all([
        importLibrary('maps'),
        importLibrary('marker'),
        importLibrary('geocoding'),
        importLibrary('streetView'),
      ]).then(() => undefined);
    } else if (configuredGoogleMapsKey !== apiKey) {
      throw new Error('Google Maps was configured with a different key.');
    }
    await googleLibrariesPromise;

    const center = this.initialCoordinates();
    this.googleMap = new google.maps.Map(this.mapElement.nativeElement, {
      center: { lat: center[0], lng: center[1] },
      zoom: this.selectionMode ? 14 : 5,
      mapTypeId: 'roadmap',
      mapTypeControl: true,
      mapTypeControlOptions: {
        mapTypeIds: ['roadmap', 'satellite'],
        position: google.maps.ControlPosition.TOP_RIGHT,
      },
      streetViewControl: true,
      fullscreenControl: true,
      gestureHandling: 'greedy',
      clickableIcons: false,
    });
    this.googleGeocoder = new google.maps.Geocoder();
    this.googleStreetViewService = new google.maps.StreetViewService();
    this.googleInfoWindow = new google.maps.InfoWindow();
    this.googleSelectedMarker = new google.maps.Marker({
      map: this.googleMap,
      visible: false,
      title: 'Ubicación seleccionada',
      icon: this.googleMarkerIcon('#e34f65', 10),
      zIndex: 1000,
    });
    this.usingGoogleMaps.set(true);
    this.googleMap.addListener('click', (event: google.maps.MapMouseEvent) => {
      if (this.selectionMode && event.latLng) {
        this.pointSelected.emit([event.latLng.lat(), event.latLng.lng()]);
      }
    });
    this.googleMap.getStreetView().addListener('visible_changed', () => {
      this.streetViewVisible.set(this.googleMap?.getStreetView().getVisible() ?? false);
    });
    this.renderMarkers();
  }

  private async initializeLeafletMap(): Promise<void> {
    const leaflet = await import('leaflet');
    const globalWithLeaflet = globalThis as typeof globalThis & { L?: typeof leaflet };
    const previousLeaflet = globalWithLeaflet.L;
    globalWithLeaflet.L = leaflet;
    try {
      await import('leaflet-rotate');
      this.leafletRotationAvailable.set(true);
    } catch (error: unknown) {
      this.leafletRotationAvailable.set(false);
      console.warn('La rotación del mapa no está disponible; se continuará sin el plugin.', error);
    } finally {
      globalWithLeaflet.L = previousLeaflet ?? leaflet;
    }
    this.leaflet = leaflet;
    const initialCoordinates = this.initialCoordinates();
    this.map = leaflet.map(this.mapElement.nativeElement, {
      rotate: true,
      rotateControl: false,
      touchRotate: true,
      shiftKeyRotate: true,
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
    this.streetMapLayer = leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(this.map);
    this.satelliteMapLayer = leaflet.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
        maxZoom: 19,
      },
    );
    this.markers = leaflet.layerGroup().addTo(this.map);
    this.selectedMarker = leaflet.layerGroup().addTo(this.map);
    this.mapResizeObserver = new ResizeObserver(() => this.map?.invalidateSize({ pan: false }));
    this.mapResizeObserver.observe(this.mapElement.nativeElement);
    requestAnimationFrame(() => this.map?.invalidateSize({ pan: false }));
    this.map.on('click', event => {
      if (this.selectionMode) this.pointSelected.emit([event.latlng.lat, event.latlng.lng]);
    });
    if (this.leafletRotationAvailable()) {
      this.map.on('rotate', () => this.mapBearing.set(this.map?.getBearing() ?? 0));
    }
    this.renderMarkers();
  }

  private initialCoordinates(): [number, number] {
    const referenceCoordinates = this.geolocatedCabeceras
      .map(cabecera => this.coordinatesFor(cabecera))
      .find((coordinates): coordinates is [number, number] => coordinates !== null);
    return this.selectionMode
      ? this.selectedCoordinates ?? referenceCoordinates ?? [4.5709, -74.2973]
      : [4.5709, -74.2973];
  }

  private renderMarkers(fitToCabeceras = true): void {
    if (this.googleMap) {
      this.renderGoogleMarkers(fitToCabeceras);
      return;
    }
    if (!this.leaflet || !this.map || !this.markers || !this.selectedMarker) return;

    this.markers.clearLayers();
    this.selectedMarker.clearLayers();
    this.renderLeafletAreas();
    const positioned = this.geolocatedCabeceras;
    for (const cabecera of positioned) {
      const coordinates = this.coordinatesFor(cabecera);
      if (!coordinates) continue;

      const marker = this.leaflet.circleMarker(coordinates, {
        color: '#ffffff',
        fillColor: this.markerColors[cabecera.id] || '#6055d9',
        fillOpacity: 0.95,
        radius: 8,
        weight: 2,
      }).bindPopup(this.createCabeceraInfo(cabecera)).addTo(this.markers);
      marker.bringToFront();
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

    if (this.selectionMode || !fitToCabeceras) return;

    if (this.boundaryCoordinates.length >= 4) {
      const bounds = this.leaflet.latLngBounds(this.boundaryCoordinates);
      this.map.fitBounds(bounds, { maxZoom: 12, padding: [24, 24] });
    } else if (positioned.length === 1) {
      const coordinates = this.coordinatesFor(positioned[0]);
      if (coordinates) this.map.setView(coordinates, 12);
    } else if (positioned.length > 1) {
      const bounds = this.leaflet.latLngBounds(
        positioned.map(cabecera => this.coordinatesFor(cabecera)!),
      );
      this.map.fitBounds(bounds, { maxZoom: 12, padding: [24, 24] });
    }
  }

  private renderGoogleMarkers(fitToCabeceras: boolean): void {
    if (!this.googleMap) return;
    this.renderGoogleAreas();
    this.googleMarkers.forEach(marker => marker.setMap(null));
    this.googleMarkers = [];
    const positioned = this.geolocatedCabeceras;

    for (const cabecera of positioned) {
      const coordinates = this.coordinatesFor(cabecera);
      if (!coordinates) continue;

      const marker = new google.maps.Marker({
        map: this.selectionMode ? null : this.googleMap,
        position: { lat: coordinates[0], lng: coordinates[1] },
        title: cabecera.nombre,
        icon: this.googleMarkerIcon(this.markerColors[cabecera.id] || '#6055d9', 8),
      });
      marker.addListener('click', () => {
        this.clickedCabeceraId = cabecera.id;
        this.cabeceraSelected.emit(cabecera);
        this.googleInfoWindow?.setContent(this.createCabeceraInfo(cabecera));
        this.googleInfoWindow?.open({ map: this.googleMap, anchor: marker });
      });
      this.googleMarkers.push(marker);
    }

    if (this.selectionMode && this.selectedCoordinates) {
      this.googleSelectedMarker?.setPosition({
        lat: this.selectedCoordinates[0],
        lng: this.selectedCoordinates[1],
      });
      this.googleSelectedMarker?.setVisible(true);
    } else {
      this.googleSelectedMarker?.setVisible(false);
    }

    if (this.selectionMode || !fitToCabeceras) return;
    if (this.boundaryCoordinates.length >= 4) {
      const bounds = new google.maps.LatLngBounds();
      this.boundaryCoordinates.forEach(([lat, lng]) => bounds.extend({ lat, lng }));
      this.googleMap.fitBounds(bounds, 48);
      google.maps.event.addListenerOnce(this.googleMap, 'idle', () => {
        if ((this.googleMap?.getZoom() ?? 0) > 12) this.googleMap?.setZoom(12);
      });
    } else if (positioned.length === 1) {
      const coordinates = this.coordinatesFor(positioned[0]);
      if (coordinates) this.googleMap.setCenter({ lat: coordinates[0], lng: coordinates[1] });
      this.googleMap.setZoom(12);
    } else if (positioned.length > 1) {
      const bounds = new google.maps.LatLngBounds();
      positioned.forEach(cabecera => {
        const coordinates = this.coordinatesFor(cabecera);
        if (coordinates) bounds.extend({ lat: coordinates[0], lng: coordinates[1] });
      });
      this.googleMap.fitBounds(bounds, 48);
      google.maps.event.addListenerOnce(this.googleMap, 'idle', () => {
        if ((this.googleMap?.getZoom() ?? 0) > 12) this.googleMap?.setZoom(12);
      });
    }
  }

  private renderLeafletAreas(): void {
    if (!this.leaflet || !this.map) return;
    if (!this.areaLayer) this.areaLayer = this.leaflet.layerGroup().addTo(this.map);
    this.areaLayer.clearLayers();
    for (const area of this.areas) {
      if (area.coordinates.length < 3) continue;
      const polygon = this.leaflet.polygon(area.coordinates, {
        color: '#ffffff',
        weight: 2,
        opacity: 0.95,
        fillColor: area.color,
        fillOpacity: 0.72,
      }).bindPopup(this.createAreaInfo(area)).addTo(this.areaLayer);
      polygon.on('click', () => {
        const cabecera = this.cabeceras.find(item => item.id === area.id);
        if (!cabecera) return;
        this.clickedCabeceraId = cabecera.id;
        this.cabeceraSelected.emit(cabecera);
      });
    }
    if (this.boundaryCoordinates.length >= 4) {
      this.leaflet.polyline(this.boundaryCoordinates, {
        color: '#253047',
        weight: 3,
        opacity: 0.95,
        interactive: false,
      }).addTo(this.areaLayer);
    }
  }

  private renderGoogleAreas(): void {
    if (!this.googleMap) return;
    this.googleAreaPolygons.forEach(polygon => polygon.setMap(null));
    this.googleAreaPolygons = [];
    for (const area of this.areas) {
      if (area.coordinates.length < 3) continue;
      const polygon = new google.maps.Polygon({
        map: this.googleMap,
        paths: area.coordinates.map(([lat, lng]) => ({ lat, lng })),
        strokeColor: '#ffffff',
        strokeOpacity: 0.95,
        strokeWeight: 2,
        fillColor: area.color,
        fillOpacity: 0.72,
        clickable: true,
      });
      polygon.addListener('click', (event: google.maps.PolyMouseEvent) => {
        const cabecera = this.cabeceras.find(item => item.id === area.id);
        if (!cabecera) return;
        this.clickedCabeceraId = cabecera.id;
        this.cabeceraSelected.emit(cabecera);
        this.googleInfoWindow?.setContent(this.createAreaInfo(area));
        if (event.latLng) this.googleInfoWindow?.setPosition(event.latLng);
        this.googleInfoWindow?.open({ map: this.googleMap });
      });
      this.googleAreaPolygons.push(polygon);
    }
    if (this.boundaryCoordinates.length >= 4) {
      this.googleAreaPolygons.push(new google.maps.Polygon({
        map: this.googleMap,
        paths: this.boundaryCoordinates.map(([lat, lng]) => ({ lat, lng })),
        strokeColor: '#253047',
        strokeOpacity: 0.95,
        strokeWeight: 3,
        fillOpacity: 0,
        clickable: false,
      }));
    }
  }

  private createAreaInfo(area: CabeceraInfluenceArea): HTMLElement {
    const content = document.createElement('div');
    content.className = 'cabecera-map-popup';
    const name = document.createElement('strong');
    name.textContent = area.nombre;
    content.append(name);
    for (const detail of area.details) {
      const line = document.createElement('p');
      line.textContent = detail;
      content.append(line);
    }
    return content;
  }

  private googleMarkerIcon(color: string, scale: number): google.maps.Symbol {
    return {
      path: google.maps.SymbolPath.CIRCLE,
      fillColor: color,
      fillOpacity: 1,
      strokeColor: '#ffffff',
      strokeWeight: 2,
      scale,
    };
  }

  private createCabeceraInfo(cabecera: Cabecera): HTMLElement {
    const content = document.createElement('div');
    content.className = 'cabecera-map-popup';
    const name = document.createElement('strong');
    name.textContent = cabecera.nombre;
    const customDetails = this.markerDetails[cabecera.id];
    if (customDetails) {
      content.append(name);
      for (const detail of customDetails) {
        const line = document.createElement('p');
        line.textContent = detail;
        content.append(line);
      }
      return content;
    }
    const zone = document.createElement('p');
    zone.textContent = `Zona: ${cabecera.zona || 'Sin especificar'}`;
    const state = document.createElement('p');
    state.textContent = `Estado: ${cabecera.estado}`;
    const leadersLabel = document.createElement('p');
    leadersLabel.textContent = `Líderes (${cabecera.lideresAsignados ?? 0})`;
    const leaders = document.createElement('p');
    const leaderNames = this.leaderNamesFor(cabecera);
    leaders.textContent = leaderNames || 'Sin líderes asignados';
    const voters = document.createElement('p');
    voters.textContent = `Votantes: ${cabecera.cantidadVotantes ?? 0}`;
    content.append(name, zone, state, leadersLabel, leaders, voters);
    return content;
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
