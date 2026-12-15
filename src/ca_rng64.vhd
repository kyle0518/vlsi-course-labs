library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
use work.lab_math.all;

entity ca_rng64 is
  port (
    clk, load_seed, sample_en : in std_logic;
    seed_in                    : in word64 := COURSE_SEED;
    ring_o                     : out word64;
    sample_o                   : out code21;
    sample_valid               : out std_logic
  );
end entity;

architecture rtl of ca_rng64 is
  signal ring : word64 := (others => '0');
  signal initialized : boolean := false;
  signal sample : code21 := (others => '0');
begin
  ring_o <= ring;
  sample_o <= sample;

  process(clk)
  begin
    if rising_edge(clk) then
      sample_valid <= '0';
      if load_seed = '1' or not initialized then
        ring <= seed_in;
        sample <= (others => '0');
        initialized <= true;
      else
        if sample_en = '1' then
          sample <= mod21(ring); -- Sample the pre-edge state; advancing is independent of enable.
          sample_valid <= '1';
        end if;
        ring <= ring_step(ring);
      end if;
    end if;
  end process;
end architecture;
