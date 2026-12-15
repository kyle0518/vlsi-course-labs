library ieee;
use ieee.std_logic_1164.all;
use work.lab_math.all;

entity min_window is
  port (
    clk, reset : in std_logic;
    data_in    : in nibble;
    newest, middle, oldest : out nibble;
    min_mask   : out mask3
  );
end entity;

architecture rtl of min_window is
  signal a, b, c : nibble := (others => '0');
begin
  newest <= a;
  middle <= b;
  oldest <= c;
  min_mask <= unique_low(a, b, c);

  process(clk)
  begin
    if rising_edge(clk) then
      if reset = '1' then
        a <= (others => '0');
        b <= (others => '0');
        c <= (others => '0');
      else
        a <= data_in;
        b <= a;
        c <= b;
      end if;
    end if;
  end process;
end architecture;
