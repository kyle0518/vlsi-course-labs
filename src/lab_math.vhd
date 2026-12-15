library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

package lab_math is
  subtype nibble is unsigned(3 downto 0);
  subtype mask3 is std_logic_vector(2 downto 0);
  subtype word64 is unsigned(63 downto 0);
  subtype code21 is unsigned(4 downto 0);

  constant COURSE_SEED : word64 := x"A5A5A5A5A5A5A5A5";

  function unique_low(a, b, c : nibble) return mask3;
  function rule4(pattern : std_logic_vector(3 downto 0)) return std_logic;
  function ring_step(cells : word64) return word64;
  function mod21(value : word64) return code21;
end package;

package body lab_math is
  function unique_low(a, b, c : nibble) return mask3 is
  begin
    if a < b and a < c then return "100"; end if;
    if b < c and b < a then return "010"; end if;
    if c < a and c < b then return "001"; end if;
    return "000";
  end function;

  function rule4(pattern : std_logic_vector(3 downto 0)) return std_logic is
  begin
    case pattern is
      when x"0" | x"3" | x"4" | x"5" | x"6" | x"B" | x"C" | x"E" => return '0';
      when others => return '1'; -- Also reproduces the original fallback for non-binary logic.
    end case;
  end function;

  function ring_step(cells : word64) return word64 is
    variable next_cells : word64;
    variable look : std_logic_vector(3 downto 0);
  begin
    for i in cells'range loop
      look := cells(i) & cells((i + 63) mod 64) &
              cells((i + 2) mod 64) & cells((i + 1) mod 64);
      next_cells(i) := rule4(look);
    end loop;
    return next_cells;
  end function;

  -- Read all 64 bits, MSB first. The temporary is at most 2*20+1 = 41.
  -- No conversion of an unsigned word to the implementation's integer type.
  function mod21(value : word64) return code21 is
    variable residue : natural range 0 to 20 := 0;
    variable doubled : natural range 0 to 41;
  begin
    for i in value'range loop
      doubled := 2 * residue;
      if value(i) = '1' then doubled := doubled + 1; end if;
      if doubled >= 21 then doubled := doubled - 21; end if;
      residue := doubled;
    end loop;
    return to_unsigned(residue, code21'length);
  end function;
end package body;
