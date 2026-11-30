# Occupancy Dashboard Implementation - TODO

## Analysis Complete ✅
- Existing architecture: Preact + Tailwind CSS, Fastify backend
- Units API: `/api/units` with filters (propertyId, buildingId, floorId, status)
- Data model: RentalUnit with occupancy_status (vacant, occupied, maintenance)
- Design system: stat-card, card, badge (success/warning/gray), form-grid, Modal, PageSkeleton
- Existing patterns: DashboardPage, UnitsPage, PropertiesPage for reference

## Implementation Tasks

### 1. Backend - Add Occupancy Dashboard API Endpoint
- [x] Add `/api/dashboard/occupancy` endpoint in reports.ts or new route
- [x] Return: units with tenant info, summary counts, filter options (properties, buildings, floors)
- [x] Support query params: propertyId, buildingId, floorId, status

### 2. Frontend - Create OccupancyDashboardPage.tsx
- [x] Create new page component at `src/client/pages/OccupancyDashboardPage.tsx`
- [x] Add route in App.tsx: `/occupancy`
- [x] Add navigation item in Layout.tsx sidebar

### 3. Occupancy Summary Cards
- [x] Total Units card
- [x] Occupied Units card (blue)
- [x] Available Units card (green)
- [x] Maintenance Units card (amber)
- [x] Occupancy % card

### 4. Filter Bar
- [x] Property dropdown
- [x] Building dropdown (dependent on property)
- [x] Floor dropdown (dependent on building)
- [x] Status dropdown (All, Vacant, Occupied, Maintenance)
- [x] Reset filters button

### 5. Unit Cards Grid
- [x] Responsive grid: 1 col mobile, 2 col tablet, 3-4 col desktop
- [x] Card design with status color indicator (left border or badge)
- [x] Display: Unit number, Property/Building/Floor, Status badge, Tenant name (if occupied), Monthly rent
- [x] Maintenance details (if status=maintenance)
- [x] Click handler to open unit detail modal

### 6. Unit Detail Modal
- [x] Full unit info: unit number, type, rent, deposit, status
- [x] Property/Building/Floor hierarchy
- [x] Tenant info (if occupied): name, phone, agreement dates
- [x] Maintenance notes (if maintenance)
- [x] Actions: Edit unit, View agreements, View invoices

### 7. Loading/Empty/Error States
- [x] PageSkeleton variant for occupancy
- [x] EmptyState for no units
- [x] Error toast handling

### 8. Integration & Polish
- [x] Add to navigation sidebar
- [x] Test responsive breakpoints
- [x] Run lint/type-check
- [x] Verify no regressions

## Status Legend
- ✅ Complete
- 🔄 In Progress
- ⏳ Pending