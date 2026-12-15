library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
use work.lab_math.all;

entity traffic_light is
  port (
    clk, reset : in std_logic;
    lights     : out mask3; -- green, yellow, red
    phase      : out unsigned(2 downto 0);
    counted    : out unsigned(1 downto 0)
  );
end entity;

architecture rtl of traffic_light is
  type phase_kind is (green_setup, green_count, yellow_to_red, red_setup, red_count, yellow_to_green);
  signal state : phase_kind := green_setup;
  signal count : natural range 0 to 2 := 0;
begin
  lights <= "100" when state = green_setup or state = green_count else
            "001" when state = red_setup or state = red_count else "010";
  phase <= to_unsigned(phase_kind'pos(state), phase'length);
  counted <= to_unsigned(count, counted'length);

  process(clk)
  begin
    if rising_edge(clk) then
      if reset = '1' then
        state <= green_setup;
        count <= 0;
      else
        case state is
          when green_setup =>
            state <= green_count;
          when green_count =>
            if count = 2 then state <= yellow_to_red;
            else count <= count + 1; end if;
          when yellow_to_red =>
            state <= red_setup;
            count <= 0;
          when red_setup =>
            state <= red_count;
          when red_count =>
            if count = 2 then state <= yellow_to_green;
            else count <= count + 1; end if;
          when yellow_to_green =>
            state <= green_setup;
            count <= 0;
        end case;
      end if;
    end if;
  end process;
end architecture;
