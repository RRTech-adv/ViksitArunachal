import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin } from "lucide-react";

interface DistrictSelectorProps {
  selectedDistrict: string;
  onDistrictChange: (district: string) => void;
  districts: string[];
}

const DistrictSelector = ({ selectedDistrict, onDistrictChange, districts }: DistrictSelectorProps) => {
  return (
    <div className="bg-card rounded-lg shadow-card p-6 border border-border">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-md bg-primary/10 grid place-items-center">
            <MapPin className="h-4 w-4 text-primary" />
          </div>
          <h2 className="text-lg font-semibold text-foreground">Select District</h2>
        </div>
        <div className="text-xs text-muted-foreground">{districts.length} available</div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-4 text-sm text-muted-foreground">Choose a district to view its overview</div>
        <div className="md:col-span-8">
          <Select value={selectedDistrict} onValueChange={onDistrictChange}>
            <SelectTrigger className="w-full h-12 text-base border-input hover:border-primary focus:border-primary">
              <div className="flex items-center gap-2 w-full">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <SelectValue placeholder="Choose a district..." />
              </div>
            </SelectTrigger>
            <SelectContent className="bg-popover z-50 max-h-72 overflow-auto">
              {districts.map((district) => (
                <SelectItem key={district} value={district} className="text-base py-3">
                  {district}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
};

export default DistrictSelector;
